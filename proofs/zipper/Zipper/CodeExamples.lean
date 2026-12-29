import Zipper.CodeFill
import Zipper.Keys
import Zipper.ShapeExamples

/-! Witnesses for S20 and S21, and controls. -/

namespace Hodos.Examples
open Zipper

/-! ## S20 (a) -/

/-- Five items need three rounds, and one list has no partner in two of them. -/
theorem witness_s20a :
    ((traversePairs 3 note [5, 6, 7, 8, 9]).run []).run = ([0, 1, 2, 3, 4], [5, 6, 7, 8, 9]) ∧
    traversePairs 3 odd [1, 2, 7, 4, 5] = .error 7 := by decide

/-- One item more than `2 ^ k` is lost, without a sign of it. -/
theorem s20a_needs_rounds :
    traversePairs 2 (fun a => (some a : Option Nat)) [5, 6, 7, 8, 9] = some [5, 6, 7, 8] := by
  decide

/-- The same algorithm, but the right one of two neighbors is run first. -/
def traverseRightFirst {F : Type → Type} [Applicative F] (k : Nat) (f : Nat → F Nat)
    (items : List Nat) : F (List Nat) :=
  let start := fun a => (fun b => [b]) <$> f a
  let join := fun left right => (fun cs bs => bs ++ cs) <$> right <*> left
  match rounds join k (items.map start) with
  | [] => pure []
  | first :: _ => first
/-- With `Option` nobody sees it. An applicative that does not commute shows it. -/
theorem s20a_not_right_first :
    traverseRightFirst 2 (fun a => (some a : Option Nat)) [5, 6, 7] = some [5, 6, 7] ∧
    traverseRightFirst (F := Collect Nat) 2 collect [5, 6, 7] = ⟨[7, 6, 5]⟩ ∧
    traverseList (F := Collect Nat) (B := Nat) collect [5, 6, 7] = ⟨[5, 6, 7]⟩ ∧
    traverseRightFirst 2 (fun a => (.error a : Except Nat Nat)) [5, 6, 7] = .error 7 := by decide

theorem s20a_needs_lawful :
    traversePairs 2 (fun a => (pure a : Count Nat)) [5, 6, 7, 8] ≠
      traverseList (fun a => (pure a : Count Nat)) [5, 6, 7, 8] := by decide

/-! ## S20 (b) -/

theorem witness_s20b : numbered.root.size = 9 ∧
    valuesOf 9 numbered.root = [0, 1, 2, 3, 4, 5, 6, 7, 8] ∧
    numbered.fill 9 [0, 1, 2, 3, 4, 5, 6, 7, 8] = numbered.map some := by
  have size : numbered.root.size ≤ 9 := by decide
  refine ⟨by decide, ?_, by decide⟩
  rw [valuesOf_eq 9 _ size]; decide
theorem witness_s20 : numbered.traverseCode 4 odd = .error 4 ∧
    atDocs.traverseCode 4 (fun a => (.ok a : Except Nat Nat)) = .ok (atDocs.map some) := by
  have h1 := (s20 Nm Nat Nat (Except Nat) odd 4).2 numbered (by decide)
  have h2 := (s20 Nm Nat Nat (Except Nat) (fun a => .ok a) 4).2 atDocs (by decide)
  rw [h1, h2]; decide
/-- A list that is too short leaves an entry with no value, and one too long is cut. -/
theorem s20b_needs_length : (extract (atDocs.top.fill 9 [1]) = some 1) ∧
    (focusAt [.docs] (atDocs.top.fill 9 [1])).map extract = some none ∧
    (leafZ.fill 9 [1, 2]) = leafZ.map some := by decide

/-! ## S21 -/

/-- A piece of a route. A fixed name is never `/`, which is the key of a parameter. -/
inductive Piece
  | fixed (text : { s : String // s ≠ "/" })
  | parameter (name : String) (codec : Nat)
deriving DecidableEq

def pieceKey : Piece → String
  | .fixed text => text.1
  | .parameter _ _ => "/"

/-- `isSame` of `route-tree-name.ts`. -/
def pieceSame : Piece → Piece → Bool
  | .parameter m c, .parameter n d => m == n && c == d
  | left, right => pieceKey left == pieceKey right

theorem piece_decides : Decides pieceKey pieceSame := by
  intro m n h
  cases m with
  | fixed s => cases n with
    | fixed t => simp [pieceSame, pieceKey, Subtype.ext_iff]
    | parameter n d => exact absurd h s.2
  | parameter m c => cases n with
    | fixed t => exact absurd h.symm t.2
    | parameter n d => simp [pieceSame]

/-- If a fixed name could be `/`, `isSame` would take it for a parameter. -/
theorem s21_needs_no_slash :
    let key : String ⊕ String → String := fun p => p.elim id fun _ => "/"
    let same : String ⊕ String → String ⊕ String → Bool := fun p q =>
      match p, q with
      | .inr m, .inr n => m == n
      | _, _ => key p == key q
    ¬ Decides key same := by
  intro key same h
  have := (h (.inl "/") (.inr "id") rfl).1 (by decide)
  cases this

abbrev R := Hodos.Zipper Piece Nat
def users : Piece := .fixed ⟨"users", by decide⟩
def posts : Piece := .fixed ⟨"posts", by decide⟩
def idPiece : Piece := .parameter "id" 0
def namePiece : Piece := .parameter "name" 0
def small (v : Nat) : Tree Piece Nat := .node v []
/-- `/users`, which has `posts` and `:id` below it. -/
def atUsers : R := ⟨.node 1 [(posts, small 2), (idPiece, .node 3 [(posts, small 4)])],
  [⟨users, 0, [], [(idPiece, small 5)]⟩]⟩
def atId : R := ⟨.node 3 [(posts, small 4)], [⟨idPiece, 1, [(posts, small 2)], []⟩,
  ⟨users, 0, [], [(idPiece, small 5)]⟩]⟩

theorem witness_s21 : (atUsers.rekey pieceKey).WF ∧
    downByKey pieceKey pieceSame idPiece atUsers = some atId ∧
    downByKey pieceKey pieceSame namePiece atUsers = none ∧
    (insertByKey pieceKey users (small 9) atUsers).isSome ∧
    (renameByKey pieceKey idPiece namePiece atId).isSome ∧
    (renameByKey pieceKey idPiece users atId).isSome := by decide
theorem witness_s21_keyWF : atUsers.KeyWF pieceKey ∧ atId.KeyWF pieceKey := by
  rw [zipper_keyWF_iff, zipper_keyWF_iff]; decide
/-- After a rename, the folder above still has the old name, and nothing goes wrong. -/
theorem witness_s21_twice :
    let once := (renameByKey pieceKey idPiece users atId).getD atId
    once.path = [users, users] ∧
      renameByKey pieceKey idPiece idPiece once = some atId ∧
      renameByKey pieceKey idPiece posts once = none := by decide

/-- The model adds `:name` beside `:id`, and the code refuses. So S21 needs "if it succeeds". -/
theorem s21_needs_success : (insert namePiece (small 9) atUsers).isSome ∧
    insertByKey pieceKey namePiece (small 9) atUsers = none ∧
    (rename namePiece ⟨small 2, [⟨posts, 1, [], [(idPiece, small 3)]⟩]⟩).isSome ∧
    renameByKey pieceKey posts namePiece ⟨small 2, [⟨posts, 1, [], [(idPiece, small 3)]⟩]⟩ =
      none := by decide
/-- As in S12, the tree that `insert` adds has to be good itself. -/
theorem s21_needs_keyWF_t :
    let t : Tree Piece Nat := .node 9 [(idPiece, small 2), (namePiece, small 3)]
    t.WF ∧ ∃ y, insertByKey pieceKey users t atUsers = some y ∧ ¬ y.KeyWF pieceKey := by
  refine ⟨by decide, _, rfl, ?_⟩
  rw [zipper_keyWF_iff]; decide
/-- With one key twice, the code sees only the later entry. -/
theorem s21_down_needs_keyWF :
    let z : R := ⟨.node 1 [(idPiece, small 2), (namePiece, small 3)], []⟩
    z.WF ∧ (down idPiece z).isSome ∧ downByKey pieceKey pieceSame idPiece z = none := by decide
/-- An `isSame` that accepts any two names with one key leads to another parameter. -/
theorem s21_down_needs_decides : down namePiece atUsers = none ∧
    downByKey pieceKey (fun _ _ => true) namePiece atUsers = some atId := by decide
/-- One that is not even true of a name and itself finds nothing. -/
theorem s21_down_needs_refl :
    downByKey pieceKey (fun _ _ => false) idPiece atUsers = none := by decide
/-- If the old name had the key of a sibling, `rename` would let a taken key pass. -/
theorem s21_rename_needs_old :
    let z : R := ⟨small 2, [⟨posts, 1, [(idPiece, small 3)], []⟩]⟩
    (renameByKey pieceKey namePiece namePiece z).isSome ∧
      renameByKey pieceKey posts namePiece z = none := by decide

/-! ## An `isSame` that is an equivalence, and not equality -/

section Quotient
universe u w
variable {N : Type u} {K : Type w}

/--
In JavaScript, two objects can be the same name and not the same object. Let the
names of the model be the classes of `isSame`. This is possible if `isSame` is an
equivalence, and names that are the same have one key.
-/
theorem decides_quotient (key : N → K) (isSame : N → N → Bool)
    (equiv : Equivalence fun m n => isSame m n = true)
    (respects : ∀ m n, isSame m n = true → key m = key n) :
    let s : Setoid N := ⟨fun m n => isSame m n = true, equiv⟩
    ∃ (keyOf : Quotient s → K) (same : Quotient s → Quotient s → Bool),
      (∀ n, keyOf (Quotient.mk s n) = key n) ∧
      (∀ m n, same (Quotient.mk s m) (Quotient.mk s n) = isSame m n) ∧
      Decides keyOf same := by
  intro s
  refine ⟨Quotient.lift key respects, Quotient.lift₂ isSame ?_, fun _ => rfl, fun _ _ => rfl, ?_⟩
  · intro m n m' n' hm hn
    rw [Bool.eq_iff_iff]
    exact ⟨fun h => equiv.trans (equiv.symm hm) (equiv.trans h hn),
      fun h => equiv.trans hm (equiv.trans h (equiv.symm hn))⟩
  · intro p q
    induction p using Quotient.ind
    induction q using Quotient.ind
    intro _
    exact ⟨fun h => Quotient.sound h, fun h => Quotient.exact h⟩

end Quotient

end Hodos.Examples

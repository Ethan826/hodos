import Zipper.StructureRebuild
import Zipper.CodeExamples

/-!
Witnesses for S27 and S28, and controls: for each hypothesis, a case that fails
without it, and wrong variants of the code. The names are pieces of routes.
-/

namespace Hodos.Structure

universe u v w

/-! ## The property can be decided -/

section Decide
variable {N : Type u} {A : Type v} {K : Type w} [DecidableEq K]

theorem get_mem {index : Index K} {k : K} {i : Nat} (h : index.get k = some i) :
    (k, i) ∈ index := by
  induction index with
  | nil => cases h
  | cons p rest ih =>
    obtain ⟨m, j⟩ := p
    simp only [Index.get] at h
    split at h
    · rename_i e
      rw [e, Option.some.inj h]
      exact List.mem_cons_self
    · exact List.mem_cons_of_mem _ (ih h)

theorem get_of_mem {index : Index K} {p : K × Nat} (h : p ∈ index) :
    ∃ i, index.get p.1 = some i := by
  induction index with
  | nil => cases h
  | cons q rest ih =>
    obtain ⟨m, j⟩ := q
    simp only [Index.get]
    split
    · exact ⟨j, rfl⟩
    · rename_i hm
      rcases List.mem_cons.1 h with rfl | h
      · exact absurd rfl hm
      · exact ih h

theorem indexes_iff (index : Index K) (ks : List K) : Indexes index ks ↔
    (∀ p ∈ ks.zipIdx, index.get p.1 = some p.2) ∧ ∀ p ∈ index, p.1 ∈ ks := by
  constructor
  · refine fun h => ⟨fun p hp => (h _ _).2 (List.mem_zipIdx_iff_getElem?.1 hp), fun p hp => ?_⟩
    obtain ⟨i, hi⟩ := get_of_mem hp
    exact List.mem_of_getElem? ((h _ _).1 hi)
  · rintro ⟨h1, h2⟩ k i
    have at_ : ∀ i : Nat, ks[i]? = some k → index.get k = some i := fun i hi =>
      h1 (k, i) (List.mem_zipIdx_iff_getElem?.2 hi)
    refine ⟨fun h => ?_, at_ i⟩
    obtain ⟨j, hj⟩ := List.mem_iff_getElem?.1 (h2 _ (get_mem h))
    rw [← Option.some.inj ((at_ j hj).symm.trans h)]
    exact hj

instance (index : Index K) (ks : List K) : Decidable (Indexes index ks) :=
  decidable_of_iff _ (indexes_iff index ks).symm
instance (key : N → K) (t : CodeTree K N A) : Decidable (IndexRight key t) :=
  inferInstanceAs (Decidable (Indexes _ _))

mutual
def treeDecGood (key : N → K) : (t : CodeTree K N A) → Decidable (t.Good key)
  | .node _ es index n =>
    match (inferInstance : Decidable (Indexes index (keys key es))),
        decEq n (1 + (es.map fun p => p.2.size).sum), kidsDecGood key es with
    | isTrue h, isTrue h', isTrue h'' => isTrue (by rw [CodeTree.Good]; exact ⟨h, h', h''⟩)
    | isFalse h, _, _ => isFalse (by rw [CodeTree.Good]; exact fun e => h e.1)
    | _, isFalse h, _ => isFalse (by rw [CodeTree.Good]; exact fun e => h e.2.1)
    | _, _, isFalse h => isFalse (by rw [CodeTree.Good]; exact fun e => h e.2.2)
def kidsDecGood (key : N → K) : (es : List (N × CodeTree K N A)) → Decidable (GoodKids key es)
  | [] => isTrue (by rw [GoodKids]; trivial)
  | (_, t) :: es =>
    match treeDecGood key t, kidsDecGood key es with
    | isTrue h, isTrue h' => isTrue (by rw [GoodKids]; exact ⟨h, h'⟩)
    | isFalse h, _ => isFalse (by rw [GoodKids]; exact fun e => h e.1)
    | _, isFalse h => isFalse (by rw [GoodKids]; exact fun e => h e.2)
end

instance (key : N → K) (t : CodeTree K N A) : Decidable (t.Good key) := treeDecGood key t

omit [DecidableEq K] in
theorem free_zipIdx (ks : List K) (k : K) (p : Nat) :
    (∀ i : Nat, ks[i]? = some k → i = p) ↔ ∀ q ∈ ks.zipIdx, q.1 = k → q.2 = p :=
  ⟨fun h q hq e => h q.2 (e ▸ List.mem_zipIdx_iff_getElem?.1 hq),
    fun h i hi => h (k, i) (List.mem_zipIdx_iff_getElem?.2 hi) rfl⟩

def zipperDecGood (key : N → K) : (z : CodeZipper K N A) → Decidable (z.Good key)
  | .atTop t => treeDecGood key t
  | .under t above p n =>
    have := zipperDecGood key above
    have := decidable_of_iff _ (free_zipIdx (keys key above.focusOf.entries) (key n) p).symm
    inferInstanceAs (Decidable (above.Good key ∧ t.Good key ∧
      p < above.focusOf.entries.length ∧
        ∀ i, (keys key above.focusOf.entries)[i]? = some (key n) → i = p))

instance (key : N → K) (z : CodeZipper K N A) : Decidable (z.Good key) := zipperDecGood key z

end Decide

namespace Examples
open CodeZipper Hodos.Examples

abbrev CT := CodeTree String Piece Nat
abbrev CZ := CodeZipper String Piece Nat

/-! ## Names of files: the key decides the name -/

/-- If no two names have one key, then `isSame` by the key is what S27 asks for. -/
theorem decides_of_injective {N : Type u} {K : Type w} [DecidableEq K] (key : N → K)
    (injective : ∀ m n, key m = key n → m = n) : Decides key fun m n => key m == key n := by
  intro m n h
  simp only [beq_iff_eq, h, true_iff]
  exact injective m n h

/-! ## Witnesses -/

/-- `===` that is true for equal values, and one that is never true. Both are allowed. -/
def always : Identity String Piece Nat := ⟨fun s t => s == t, fun m n => m == n⟩
def never : Identity String Piece Nat := ⟨fun _ _ => false, fun _ _ => false⟩
theorem always_sound : always.Sound := ⟨fun _ _ => eq_of_beq, fun _ _ => eq_of_beq⟩
theorem never_sound : never.Sound := ⟨nofun, nofun⟩

def leaf (a : Nat) : CT := makeChecked pieceKey a []
def folder : CT := makeChecked pieceKey 1 [(posts, leaf 2), (idPiece, leaf 3)]
/-- `/`, with `users` and `posts`. In `users` are `posts` and `:id`. -/
def start : CZ := .atTop (makeChecked pieceKey 0 [(users, folder), (posts, leaf 5)])
def get (z : Option CZ) : CZ := z.getD start

/-- In `/users/:id`, after a new value in `users`, and a new value and name in `:id`. -/
def pending : CZ :=
  let inUsers := edit (· + 10) (get (down pieceKey pieceSame users start))
  let inId := edit (· + 20) (get (down pieceKey pieceSame idPiece inUsers))
  get (rename pieceKey namePiece inId)

/-- The hypotheses of S27 hold, with edits that wait at two depths. -/
theorem witness_s27 : start.Good pieceKey ∧ pending.Good pieceKey ∧ pending.depth = 2 ∧
    pending.meaning.path = [users, namePiece] ∧ segments 2 pending = [users, namePiece] ∧
    pending.focusOf.value = 23 ∧
    (root pieceKey (fun _ => always) 2 pending).meaning =
      .node 0 [(users, .node 11 [(posts, .node 2 []), (namePiece, .node 23 [])]),
        (posts, .node 5 [])] := by decide
/-- The property does not say that the focus or the name is that of the entry above. -/
theorem property_not_entry : ∃ above, pending = under (leaf 23) above 1 namePiece ∧
    entryAt 1 above.focusOf = some (idPiece, leaf 3) ∧
    ∃ top, above = under above.focusOf top 0 users ∧
      (entryAt 0 top.focusOf).map (fun e => e.2.value) = some 1 ∧ above.focusOf.value = 11 :=
  ⟨get (some (edit (· + 10) (get (down pieceKey pieceSame users start)))), by decide, by decide,
    start, by decide⟩
/-- The top, after all of these edits. -/
def changed : CZ := top pieceKey (fun _ => always) 2 pending
/-- Both branches of `closeOver`: the very folder, and a new one with the new entry. -/
theorem witness_branches :
    let inUsers := get (down pieceKey pieceSame users changed)
    up pieceKey always inUsers = some changed ∧
    (up pieceKey never inUsers).map meaning = some changed.meaning ∧
    (up pieceKey always (edit (· + 1) inUsers)).map meaning =
      Zipper.up (edit (· + 1) inUsers).meaning ∧
    up pieceKey always (edit (· + 1) inUsers) ≠ some changed := by decide
/-- Each edit succeeds here, and `insert` and `rename` refuse a taken key. -/
theorem witness_edits : (insert pieceKey users folder pending).isSome ∧
    (remove pieceKey pending).isSome ∧ (rename pieceKey idPiece pending).isSome ∧
    rename pieceKey posts pending = none ∧ remove pieceKey start = none ∧
    insert pieceKey posts (leaf 1) start = none ∧
    (follow pieceKey pieceSame [users, idPiece] start).isSome ∧
    follow pieceKey pieceSame [users, namePiece] start = none := by decide
theorem witness_s28 : IndexRight pieceKey folder ∧
    IndexRight pieceKey (setEntry pieceKey 0 (users, leaf 7) folder) ∧
    (setEntry pieceKey 0 (users, leaf 7) folder).positions = [("users", 0), ("/", 1)] ∧
    (setEntry pieceKey 1 (namePiece, leaf 7) folder).positions = folder.positions ∧
    (dropEntry pieceKey 0 folder).positions = [("/", 0)] ∧
    (addEntry pieceKey (users, leaf 7) folder).positions =
      [("posts", 0), ("/", 1), ("users", 2)] := by decide
/-- The tree of `start` has five entries, so five steps are enough. -/
theorem witness_callers : start.focusOf.meaning.size = 5 ∧ start.focusOf.Good pieceKey ∧
    (rebuildWith 5 refill (fun _ order => order) start).Good pieceKey ∧
    (rebuildWith 5 refill (fun _ order => order) start).meaning =
      .node 0 [(users, .node 1 [(posts, .node 2 []), (idPiece, .node 3 [])]),
        (posts, .node 4 [])] := by decide

/-! ## Wrong variants of the code -/

/-- `closeOver` that keeps the folder if only the names are equal. -/
def closeOverByName (t : CT) (place : Place String Piece Nat) : CZ :=
  match entryAt place.position place.above.focusOf with
  | none => close pieceKey t place
  | some entry => if entry.1 == place.name then place.above else close pieceKey t place
/-- It loses an edit. -/
theorem wrong_closeOver :
    let edited := edit (· + 1) (get (down pieceKey pieceSame users start))
    edited.Good pieceKey ∧
    edited.placeOf.map (fun place => (closeOverByName edited.focusOf place).meaning) =
      some start.meaning ∧
    Zipper.up edited.meaning ≠ some start.meaning := by decide

/-- `setEntry` that keeps the old index after a new key. -/
def setEntryKept (position : Nat) (entry : Piece × CT) (t : CT) : CT :=
  refill t t.value (t.entries.zipIdx.map fun p => if p.2 = position then entry else p.1)
/-- The new name is not found, and its key is free for a second entry. -/
theorem wrong_setEntry :
    let kept := setEntryKept 0 (users, leaf 7) folder
    let right := setEntry pieceKey 0 (users, leaf 7) folder
    kept.meaning = right.meaning ∧ right.Good pieceKey ∧ ¬ IndexRight pieceKey kept ∧
    down pieceKey pieceSame users (.atTop kept) = none ∧
    (down pieceKey pieceSame users (.atTop right)).isSome ∧
    (insert pieceKey users (leaf 8) (.atTop kept)).isSome ∧
    insert pieceKey users (leaf 8) (.atTop right) = none := by decide

/-- `rename` that counts the entry of the focus as a sibling. -/
def renameCounted (n : Piece) (z : CZ) : Option CZ :=
  (z.placeOf.bind fun place => refuseFault (fun _ => { place with name := n })
    (faultOf pieceKey n (fun _ => true) place.above.focusOf)).map fun place => moveTo place z
/-- It refuses the name that the focus has, and, after a rename, the name that it had. -/
theorem wrong_rename :
    let inUsers := get (down pieceKey pieceSame users start)
    renameCounted users inUsers = none ∧
    (rename pieceKey users inUsers).map meaning = Zipper.rename users inUsers.meaning ∧
    (rename pieceKey users inUsers).isSome ∧
    renameCounted idPiece pending = none ∧ (rename pieceKey idPiece pending).isSome := by decide

/-! ## Each hypothesis is needed -/

/-- `Decides`: an `isSame` that accepts each name of one key finds another parameter. -/
theorem s27_needs_decides :
    let inUsers := get (down pieceKey pieceSame users start)
    inUsers.Good pieceKey ∧ (down pieceKey (fun _ _ => true) namePiece inUsers).isSome ∧
    Zipper.down namePiece inUsers.meaning = none := by decide
/-- `Good`, for the tree at the top: with a wrong index, `down` misses an entry. -/
theorem s27_needs_index :
    let z : CZ := .atTop (.node 0 [(users, leaf 1)] [] 2)
    ¬ z.Good pieceKey ∧ down pieceKey pieceSame users z = none ∧
    (Zipper.down users z.meaning).isSome := by decide
/-- `Good`, for the position: with none there, `up` loses the focus. -/
theorem s27_needs_position :
    let z : CZ := .under (leaf 9) start 2 namePiece
    ¬ z.Good pieceKey ∧ (up pieceKey always z).map meaning = some start.meaning ∧
    Zipper.up z.meaning ≠ some start.meaning := by decide
/-- `Good`, for the name: if a sibling has its key, `up` gives a folder with a key twice. -/
theorem s27_needs_free_name :
    let z : CZ := .under (leaf 9) start 0 posts
    ¬ z.Good pieceKey ∧ ∃ y, up pieceKey always z = some y ∧ ¬ y.Good pieceKey ∧
      ¬ y.meaning.KeyWF pieceKey := by
  refine ⟨by decide, _, rfl, by decide, ?_⟩
  rw [zipper_keyWF_iff]; decide
/-- `Good`, for the folder above: `up` can give it back as it is. -/
theorem s27_needs_above :
    let above : CZ := .atTop (.node 0 [(users, leaf 1)] [] 2)
    let z : CZ := .under (leaf 1) above 0 users
    ¬ z.Good pieceKey ∧ up pieceKey always z = some above ∧ ¬ above.Good pieceKey := by decide
/-- `Sound`: if `===` were true for trees or names that differ, `up` would lose the edit. -/
theorem s27_needs_sound :
    let inUsers := get (down pieceKey pieceSame users start)
    up pieceKey ⟨fun _ _ => true, fun m n => m == n⟩ (edit (· + 1) inUsers) = some start ∧
    up pieceKey ⟨fun s t => s == t, fun _ _ => true⟩ (get (rename pieceKey idPiece inUsers)) =
      some start ∧
    Zipper.up (edit (· + 1) inUsers).meaning ≠ some start.meaning ∧
    Zipper.up (get (rename pieceKey idPiece inUsers)).meaning ≠ some start.meaning := by decide
/-- A tree with two parameters beside each other, which `makeTree` refuses. -/
def twoParameters : CT := makeChecked pieceKey 9 [(idPiece, leaf 1), (namePiece, leaf 2)]
/-- The trees of `atTop`, `replace`, and `insert` have to have the property. -/
theorem s27_needs_good_tree : ¬ (CodeZipper.atTop twoParameters).Good pieceKey ∧
    ¬ (replace twoParameters start).Good pieceKey ∧
    ∃ y, insert pieceKey idPiece twoParameters start = some y ∧ ¬ y.Good pieceKey :=
  ⟨by decide, by decide, _, rfl, by decide⟩
/-- One step less than the depth: `root` is a folder below the top, and a name is missing. -/
theorem s27_needs_steps : pending.depth = 2 ∧ segments 1 pending = [namePiece] ∧
    (root pieceKey (fun _ => always) 1 pending).value = 11 := by decide
/-- The kept size and the keys of the meaning can be wrong without `Good`. -/
theorem s27_size_needs_good : ¬ (CodeTree.node 0 [] [] 7 : CT).Good pieceKey ∧
    (CodeTree.node 0 [] [] 7 : CT).meaning.size = 1 := by decide
theorem s27_keyWF_needs_good :
    ¬ (CodeZipper.atTop twoParameters).meaning.KeyWF pieceKey := by
  rw [zipper_keyWF_iff]; decide
/-- `makeTree` looks at its own entries only, so the trees below have to be good before. -/
theorem s27_start_needs_good : makeTree pieceKey 0 [(idPiece, leaf 1), (namePiece, leaf 2)] = none ∧
    ∃ t, makeTree pieceKey 0 [(users, twoParameters)] = some t ∧ ¬ t.Good pieceKey :=
  ⟨by decide, _, rfl, by decide⟩

/-- In S28, the keys of the new entries have to be apart, for each function that takes some. -/
theorem s28_needs_apart : ¬ IndexRight pieceKey twoParameters ∧
    ¬ IndexRight pieceKey (setEntry pieceKey 0 (namePiece, leaf 7) folder) ∧
    ¬ IndexRight pieceKey (addEntry pieceKey (namePiece, leaf 7) folder) := by decide
/-- What `refill` asks: the same keys, and in the same order. Fewer do not do either. -/
theorem s28_refill_needs_keys :
    ¬ IndexRight pieceKey (refill folder 0 [(users, leaf 2), (idPiece, leaf 3)]) ∧
    ¬ IndexRight pieceKey (refill folder 0 [(idPiece, leaf 3), (posts, leaf 2)]) ∧
    ¬ IndexRight pieceKey (refill folder 0 [(posts, leaf 2)]) ∧
    IndexRight pieceKey (refill folder 0 [(posts, leaf 8), (namePiece, leaf 9)]) := by decide
/-- The index of before has to be right, for `refill`, `setEntry`, and `dropEntry`. -/
theorem s28_needs_right :
    let stale : CT := .node 0 [(users, leaf 1)] [] 2
    ¬ IndexRight pieceKey stale ∧ ¬ IndexRight pieceKey (refill stale 0 [(users, leaf 1)]) ∧
    ¬ IndexRight pieceKey (setEntry pieceKey 0 (users, leaf 2) stale) ∧
    ¬ IndexRight pieceKey (dropEntry pieceKey 0 (makeChecked pieceKey 0
      [(users, leaf 1), (idPiece, leaf 2), (namePiece, leaf 3)])) := by decide
/-- With too few steps, `rebuild` would not have the entries, so the grant would fail. -/
theorem s28_callers_needs_steps :
    ¬ rebuildWith 1 (fun old _ es => Granted old es ∧ ∀ e ∈ es, e.2) (fun _ i => i) start ∧
    ¬ (rebuildWith 1 refill (fun _ i => i) start).Good pieceKey := by
  refine ⟨fun h => ?_, by decide⟩
  exact absurd h.1 (by unfold Granted; decide)
/-- A tree that is not good stays so. -/
theorem s28_callers_needs_good :
    ¬ (rebuildWith 3 refill (fun _ i => i) (.atTop twoParameters)).Good pieceKey := by decide

end Examples
end Hodos.Structure

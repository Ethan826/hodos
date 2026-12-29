import Zipper.CodeStatements
import Zipper.TraversalOrder

/-! S20 (a): joining neighbors, round after round, is the usual traversal of a list. -/

namespace Hodos

universe u v w
variable {A : Type v} {B : Type u}

/-! ## The rounds, on lists -/

section Rounds
variable {L : Type w}

theorem joinNeighbors_nil (join : L → L → L) : joinNeighbors join [] = [] := rfl

theorem joinNeighbors_one (join : L → L → L) (a : L) : joinNeighbors join [a] = [a] := rfl

/-- The definition by indexes takes two lists at a time. -/
theorem joinNeighbors_two (join : L → L → L) (a b : L) (ls : List L) :
    joinNeighbors join (a :: b :: ls) = join a b :: joinNeighbors join ls := by
  have shift : ((ls.zipIdx 2).filter fun p => p.2 % 2 == 0).map Prod.fst =
      ((ls.zipIdx 0).filter fun p => p.2 % 2 == 0).map Prod.fst := by
    rw [List.zipIdx_eq_map_add (l := ls) (i := 2), List.filter_map, List.map_map]
    simp [Function.comp_def]
  simp only [joinNeighbors, List.zipIdx_cons, Nat.zero_add, Nat.reduceAdd]
  rw [List.filter_cons_of_pos (by rfl), List.filter_cons_of_neg (by simp), List.map_cons,
    shift, List.mapIdx_cons]
  congr 1
  congr 1
  funext half left
  have e : (half + 1) * 2 + 1 = half * 2 + 1 + 1 + 1 := by omega
  rw [e, List.getElem?_cons_succ, List.getElem?_cons_succ]

/-- Joining commutes with a function that takes `++` to `join`. -/
theorem joinNeighbors_map {T : Type v} (join : L → L → L) (g : List T → L)
    (hg : ∀ xs ys, join (g xs) (g ys) = g (xs ++ ys)) : (parts : List (List T)) →
      joinNeighbors join (parts.map g) = (joinNeighbors (· ++ ·) parts).map g
  | [] => rfl
  | [_] => rfl
  | xs :: ys :: parts => by
    simp only [List.map_cons, joinNeighbors_two, hg, joinNeighbors_map join g hg parts]

theorem rounds_map {T : Type v} (join : L → L → L) (g : List T → L)
    (hg : ∀ xs ys, join (g xs) (g ys) = g (xs ++ ys)) (k : Nat) (parts : List (List T)) :
    rounds join k (parts.map g) = (rounds (· ++ ·) k parts).map g := by
  induction k generalizing parts with
  | zero => rfl
  | succ k ih => simp only [rounds, joinNeighbors_map join g hg, ih]

theorem joinNeighbors_flatten {T : Type v} : (parts : List (List T)) → (m : Nat) →
    ((joinNeighbors (· ++ ·) parts).take m).flatten = (parts.take (2 * m)).flatten
  | _, 0 => by simp
  | [], _ + 1 => by simp [joinNeighbors_nil]
  | [_], m + 1 => by simp [joinNeighbors_one, show 2 * (m + 1) = 2 * m + 1 + 1 by omega]
  | xs :: ys :: parts, m + 1 => by
    simp only [joinNeighbors_two, show 2 * (m + 1) = 2 * m + 1 + 1 by omega, List.take_succ_cons,
      List.flatten_cons, joinNeighbors_flatten parts m, List.append_assoc]

/-- After `k` rounds, the first list holds the first `2 ^ k` of the lists at the start. -/
theorem rounds_head {T : Type v} (k : Nat) (parts : List (List T)) :
    ((rounds (· ++ ·) k parts).head?).getD [] = (parts.take (2 ^ k)).flatten := by
  induction k generalizing parts with
  | zero => cases parts <;> simp [rounds]
  | succ k ih =>
    rw [rounds, ih, joinNeighbors_flatten, Nat.pow_succ, Nat.mul_comm]

theorem flatten_singles {T : Type v} (items : List T) :
    (items.map fun a => [a]).flatten = items := by
  induction items with
  | nil => rfl
  | cons a as ih => simp only [List.map_cons, List.flatten_cons, ih]; rfl

end Rounds

/-! ## The applicative -/

section Applicative
variable {F : Type u → Type w} [Applicative F] [LawfulApplicative F]

theorem traverseList_append (f : A → F B) (xs ys : List A) :
    (fun bs cs => bs ++ cs) <$> traverseList f xs <*> traverseList f ys =
      traverseList f (xs ++ ys) := by
  induction xs with
  | nil =>
    simp only [traverseList, map_pure, pure_seq, List.nil_append]
    exact id_map' _
  | cons a xs ih =>
    simp only [List.cons_append, traverseList, ← ih]
    simp only [seq_seq_nf, seq_map_nf, map_seq_nf, Functor.map_map, Function.comp_def,
      List.cons_append]

theorem traverseList_one (f : A → F B) (a : A) :
    traverseList f [a] = (fun b => [b]) <$> f a := by
  simp only [traverseList, seq_pure, Functor.map_map]

theorem traversePairs_take (f : A → F B) (items : List A) (k : Nat) :
    traversePairs k f items = traverseList f (items.take (2 ^ k)) := by
  have start : (items.map fun a => (fun b => [b]) <$> f a) =
      (items.map fun a => [a]).map (traverseList f) := by
    simp only [List.map_map, Function.comp_def, traverseList_one]
  have head := rounds_head k (items.map fun a => [a])
  rw [← List.map_take, flatten_singles] at head
  simp only [traversePairs, start]
  rw [rounds_map _ (traverseList f) (traverseList_append f), ← head]
  cases rounds (· ++ ·) k (items.map fun a => [a]) with
  | nil => rfl
  | cons part parts => rfl

theorem traverseByAdding_eq (f : A → F B) (items : List A) :
    traverseByAdding f items = traverseList f items := by
  suffices h : ∀ done, items.foldl
      (fun done a => (fun bs b => bs ++ [b]) <$> done <*> f a) (traverseList f done) =
        traverseList f (done ++ items) from h []
  induction items with
  | nil => intro done; rw [List.append_nil]; rfl
  | cons a as ih =>
    intro done
    have e : (fun bs b => bs ++ [b]) <$> traverseList f done <*> f a =
        traverseList f (done ++ [a]) := by
      rw [← traverseList_append, traverseList_one, seq_map_nf, Functor.map_map]
      rfl
    rw [List.foldl_cons, e, ih, List.append_assoc]; rfl

end Applicative

theorem s20a_exact : S20a_exact.{u, v, w} := fun _ _ _ _ _ f items k =>
  traversePairs_take f items k

theorem s20a : S20a.{u, v, w} := fun _ _ _ _ _ f items k =>
  ⟨traverseByAdding_eq f items, fun h => by rw [traversePairs_take, List.take_of_length_le h]⟩

end Hodos

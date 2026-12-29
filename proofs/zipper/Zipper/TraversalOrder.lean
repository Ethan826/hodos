import Zipper.TraversalLaws
import Zipper.Edit

/-! S15, S16, and S18: the order of `traverse`, and `edit`. -/

namespace Hodos
open Zipper

universe u v w
variable {N : Type u} {A : Type v} {B : Type u}

/-! S15 -/

theorem root_under (z : Zipper N B) (c : Crumb N B) : (z.under c).root = plug c z.root := by
  obtain ⟨t, cs⟩ := z
  simp only [root, Zipper.under]
  induction cs generalizing t with
  | nil => rfl
  | cons d cs ih => exact ih _

section Root
variable {F : Type u → Type w} [Applicative F] [LawfulApplicative F]

theorem traverseKids_append (f : A → F B) (xs ys : List (N × Tree N A)) :
    traverseKids f (xs ++ ys) =
      (fun xs ys => xs ++ ys) <$> traverseKids f xs <*> traverseKids f ys := by
  induction xs with
  | nil =>
    simp only [List.nil_append, traverseKids, map_pure, pure_seq]
    exact (id_map' _).symm
  | cons p xs ih =>
    obtain ⟨n, t⟩ := p
    simp only [List.cons_append, traverseKids, ih]
    simp only [seq_seq_nf, seq_map_nf, map_seq_nf, Functor.map_map, Function.comp_def,
      List.cons_append]

/-- `root` turns the step around a crumb into the traversal of the parent. -/
theorem root_traverseCrumb (f : A → F B) (c : Crumb N A) (t : Tree N A) (inner : F (Zipper N B))
    (h : root <$> inner = t.traverse f) :
    root <$> traverseCrumb f c inner = (plug c t).traverse f := by
  simp only [traverseCrumb, plug, Tree.traverse, traverseKids_append, traverseKids, ← h]
  simp only [seq_seq_nf, seq_map_nf, map_seq_nf, Functor.map_map, Function.comp_def,
    root_under, plug]

theorem root_traverseCrumbs (f : A → F B) (cs : List (Crumb N A)) (t : Tree N A)
    (inner : F (Zipper N B)) (h : root <$> inner = t.traverse f) :
    root <$> traverseCrumbs f cs inner = (rebuild t cs).traverse f := by
  induction cs generalizing t inner with
  | nil => exact h
  | cons c cs ih => exact ih _ _ (root_traverseCrumb f c t inner h)

end Root

theorem s15 : S15.{u, v, w} := by
  intro N A B F _ _ f z
  refine root_traverseCrumbs f z.crumbs z.focus _ ?_
  rw [Functor.map_map]
  exact id_map _

/-! S16 -/

mutual
/-- The positions of the entries of a tree, in order. -/
def positionsOf : Tree N A → List (List Nat)
  | .node _ ks => [] :: positionsFrom 0 ks
/-- The same for children, of which the first has the index `i`. -/
def positionsFrom (i : Nat) : List (N × Tree N A) → List (List Nat)
  | [] => []
  | (_, t) :: ks => (positionsOf t).map (i :: ·) ++ positionsFrom (i + 1) ks
end

/-- The value at a position. -/
def valueAt : List Nat → Tree N A → Option A
  | [], t => some t.value
  | i :: is, t => (t.children[i]?).bind fun p => valueAt is p.2

theorem followAt_value (is : List Nat) (t : Tree N A) (cs : List (Crumb N A)) :
    (followAt is ⟨t, cs⟩).map extract = valueAt is t := by
  induction is generalizing t cs with
  | nil => rfl
  | cons i is ih =>
    simp only [followAt, downAt, valueAt]
    cases t.children[i]? with
    | none => rfl
    | some p => exact ih _ _

/-- `valueAt` among children, of which the first has the index `i`. -/
def valueFrom (i : Nat) (ks : List (N × Tree N A)) : List Nat → Option A
  | [] => none
  | j :: js => if i ≤ j then (ks[j - i]?).bind fun p => valueAt js p.2 else none

theorem valueFrom_cons (i : Nat) (n : N) (t : Tree N A) (ks : List (N × Tree N A)) (j : Nat)
    (js : List Nat) : valueFrom i ((n, t) :: ks) (j :: js) =
      if j = i then valueAt js t else valueFrom (i + 1) ks (j :: js) := by
  simp only [valueFrom]
  by_cases e : j = i
  · subst e; simp
  · by_cases h : i ≤ j
    · obtain ⟨d, rfl⟩ : ∃ d, j = i + 1 + d := ⟨j - (i + 1), by omega⟩
      have e1 : i + 1 + d - i = d + 1 := by omega
      have e2 : i + 1 + d - (i + 1) = d := by omega
      simp [e1, e2, e, h, show i + 1 ≤ i + 1 + d by omega]
    · simp [e, h, show ¬ i + 1 ≤ j by omega]

mutual
theorem mem_positionsOf : (t : Tree N A) → (is : List Nat) →
    (is ∈ positionsOf t ↔ (valueAt is t).isSome)
  | .node a ks, [] => by simp [positionsOf, valueAt]
  | .node a ks, i :: is => by
    simp only [positionsOf, List.mem_cons, reduceCtorEq, false_or, mem_positionsFrom 0 ks]
    simp [valueFrom, valueAt, Tree.children]
theorem mem_positionsFrom (i : Nat) : (ks : List (N × Tree N A)) → (is : List Nat) →
    (is ∈ positionsFrom i ks ↔ (valueFrom i ks is).isSome)
  | [], [] => by simp [positionsFrom, valueFrom]
  | [], j :: js => by simp [positionsFrom, valueFrom]
  | (n, t) :: ks, [] => by
    simp [positionsFrom, mem_positionsFrom (i + 1) ks, valueFrom]
  | (n, t) :: ks, j :: js => by
    simp only [positionsFrom, List.mem_append, List.mem_map, mem_positionsFrom (i + 1) ks,
      valueFrom_cons, List.cons.injEq, mem_positionsOf t]
    by_cases e : j = i
    · subst e
      simp [valueFrom, show ¬ j + 1 ≤ j by omega]
    · simp only [e, ite_false, or_iff_right_iff_imp]
      rintro ⟨_, _, h, _⟩
      exact absurd h.symm e
end

mutual
theorem sorted_positionsOf : (t : Tree N A) → (positionsOf t).Pairwise (· < ·)
  | .node a ks => by
    refine List.pairwise_cons.2 ⟨?_, sorted_positionsFrom 0 ks⟩
    intro is h
    cases is with
    | nil => simp [mem_positionsFrom, valueFrom] at h
    | cons j js => exact List.Lex.nil
theorem sorted_positionsFrom (i : Nat) :
    (ks : List (N × Tree N A)) → (positionsFrom i ks).Pairwise (· < ·)
  | [] => List.Pairwise.nil
  | (n, t) :: ks => by
    refine List.pairwise_append.2 ⟨?_, sorted_positionsFrom (i + 1) ks, ?_⟩
    · exact List.pairwise_map.2 ((sorted_positionsOf t).imp fun h => List.Lex.cons h)
    · intro is h js h'
      obtain ⟨is, -, rfl⟩ := List.mem_map.1 h
      rw [mem_positionsFrom] at h'
      cases js with
      | nil => simp [valueFrom] at h'
      | cons j js =>
        by_cases e : i + 1 ≤ j
        · exact List.Lex.rel (by omega)
        · simp [valueFrom, e] at h'
end

theorem valueFrom_tail (i : Nat) (n : N) (t : Tree N A) (ks : List (N × Tree N A)) :
    (positionsFrom (i + 1) ks).map (valueFrom i ((n, t) :: ks)) =
      (positionsFrom (i + 1) ks).map (valueFrom (i + 1) ks) := by
  refine List.map_congr_left fun is h => ?_
  rw [mem_positionsFrom] at h
  cases is with
  | nil => rfl
  | cons j js =>
    rw [valueFrom_cons]
    by_cases e : j = i
    · subst e
      simp [valueFrom, show ¬ j + 1 ≤ j by omega] at h
    · simp [e]

mutual
theorem tree_collect : (t : Tree N A) → (t.traverse (B := B) collect).items.map some =
    (positionsOf t).map fun is => valueAt is t
  | .node a ks => by
    have h := kids_collect 0 ks
    have e : (positionsFrom 0 ks).map (fun is => valueAt is (.node a ks)) =
        (positionsFrom 0 ks).map (valueFrom 0 ks) := by
      refine List.map_congr_left fun is h => ?_
      rw [mem_positionsFrom] at h
      cases is with
      | nil => simp [valueFrom] at h
      | cons j js => simp [valueFrom, valueAt, Tree.children]
    simp only [positionsOf, List.map_cons, e, ← h]
    rfl
theorem kids_collect (i : Nat) : (ks : List (N × Tree N A)) →
    (traverseKids (B := B) collect ks).items.map some =
      (positionsFrom i ks).map (valueFrom i ks)
  | [] => rfl
  | (n, t) :: ks => by
    have h1 := tree_collect t
    have h2 := kids_collect (i + 1) ks
    have e : (traverseKids (B := B) collect ((n, t) :: ks)).items =
      (t.traverse (B := B) collect).items ++ (traverseKids (B := B) collect ks).items := rfl
    rw [e, List.map_append, h1, h2, positionsFrom, List.map_append, valueFrom_tail, List.map_map]
    congr 1
    refine List.map_congr_left fun is _ => ?_
    simp [Function.comp, valueFrom_cons]
end

theorem inOrder_positionsOf (t : Tree N A) : InOrder t (positionsOf t) := by
  refine ⟨sorted_positionsOf t, fun is => ?_⟩
  rw [mem_positionsOf, ← followAt_value is t [], Option.isSome_map]

theorem tree_collect_valuesAt (t : Tree N A) :
    (t.traverse (B := B) collect).items.map some = valuesAt t (positionsOf t) := by
  simp only [tree_collect, valuesAt, followAt_value]

theorem s16 : S16.{u, v} := by
  intro N A B
  refine ⟨fun t => ⟨_, inOrder_positionsOf t, tree_collect_valuesAt t⟩, fun z =>
    ⟨_, inOrder_positionsOf z.root, ?_⟩⟩
  have h : (z.traverse (B := B) collect).items = (z.root.traverse (B := B) collect).items :=
    congrArg Collect.items (s15 N A B (Collect A) collect z)
  rw [h, tree_collect_valuesAt]

/-! S18 -/

theorem mapKids_append {C : Type w} (f : A → C) (xs ys : List (N × Tree N A)) :
    mapKids f (xs ++ ys) = mapKids f xs ++ mapKids f ys := by
  induction xs with
  | nil => rfl
  | cons p xs ih =>
    obtain ⟨n, t⟩ := p
    simp only [List.cons_append, mapKids, ih]

theorem shape_rebuild {s t : Tree N A} (cs : List (Crumb N A)) (h : s.shape = t.shape) :
    (rebuild s cs).shape = (rebuild t cs).shape := by
  induction cs generalizing s t with
  | nil => exact h
  | cons c cs ih =>
    refine ih ?_
    simp only [Tree.shape] at h
    simp only [Tree.shape, plug, Tree.map, mapKids_append, mapKids, h]

theorem s18 : S18.{u, v} := by
  intro N A f g z
  obtain ⟨⟨a, ks⟩, cs⟩ := z
  refine ⟨rfl, rfl, rfl, rfl, shape_rebuild cs rfl, fun h => ?_⟩
  have h' : (Tree.node a ks).WF := wf_of_rebuild (cs := cs) h
  exact wf_rebuild (t := .node a ks) h ((wf_node _ _).2 ((wf_node a ks).1 h'))

end Hodos

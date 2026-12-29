import Zipper.ShapeStatements
import Zipper.TraversalOrder

/-! S19: whatever the effects, the names, the order, and the path stay. -/

namespace Hodos
open Zipper

universe u v w
variable {N : Type u} {A : Type v} {B : Type u}

section Fixed
variable {F : Type u → Type w} [Applicative F] [LawfulApplicative F] {X Y Z : Type u}

/-- If `h` always gives `k` on the results of `a`, then so it does as an argument. -/
theorem seq_fixed {h : X → Y} {k : Y} {a : F X} (e : h <$> a = (fun _ => k) <$> a)
    (g : F (Y → Z)) :
    (fun g x => g (h x)) <$> g <*> a = (fun g _ => g k) <$> g <*> a := by
  have := congrArg (g <*> ·) e
  simp only [seq_map_nf] at this
  exact this

end Fixed

section Shape
variable {F : Type u → Type w} [Applicative F] [LawfulApplicative F]

/-- The names and the order of a list of children, without the values. -/
def kidsShape {C : Type w} (ks : List (N × Tree N C)) : List (N × Tree N Unit) :=
  mapKids (fun _ => ()) ks

mutual
theorem tree_shape (f : A → F B) : (t : Tree N A) →
    (fun y : Tree N B => y.shape) <$> t.traverse f =
      (fun _ : Tree N B => t.shape) <$> t.traverse f
  | .node a ks => by
    have h := seq_fixed (kids_shape f ks)
      ((fun (_ : B) ks' => (Tree.node () ks' : Tree N Unit)) <$> f a)
    simp only [Functor.map_map] at h
    simp only [Tree.traverse, map_seq_nf, Functor.map_map]
    exact h
theorem kids_shape (f : A → F B) : (ks : List (N × Tree N A)) →
    (fun ys : List (N × Tree N B) => kidsShape ys) <$> traverseKids f ks =
      (fun _ : List (N × Tree N B) => kidsShape ks) <$> traverseKids f ks
  | [] => by simp only [traverseKids, map_pure]; rfl
  | (n, t) :: ks => by
    have h1 := seq_fixed (kids_shape f ks)
      ((fun (t' : Tree N B) ks' => (n, t'.shape) :: ks') <$> t.traverse f)
    have h2 := seq_fixed (tree_shape f t)
      (pure fun (t' : Tree N Unit) (_ : List (N × Tree N B)) => (n, t') :: kidsShape ks)
    simp only [Functor.map_map, map_pure, pure_seq] at h1 h2
    simp only [traverseKids, map_seq_nf, Functor.map_map]
    exact h1.trans (congrArg (· <*> traverseKids f ks) h2)
end

/-- What S19 says of a zipper: its names and their order, and its path. -/
def outline {C : Type w} (z : Zipper N C) : Tree N Unit × List N := (z.root.shape, z.path)

/-- The outline with one more crumb above. -/
def outlineUnder (n : N) (before : List (N × Tree N Unit)) (inner : Tree N Unit × List N)
    (after : List (N × Tree N Unit)) : Tree N Unit × List N :=
  (.node () (before ++ (n, inner.1) :: after), n :: inner.2)

theorem outline_under {C : Type u} (z : Zipper N C) (c : Crumb N C) : outline (z.under c) =
    outlineUnder c.name (kidsShape c.before) (outline z) (kidsShape c.after) := by
  refine Prod.ext ?_ ?_
  · simp only [outline, outlineUnder, root_under, Tree.shape, plug, Tree.map, mapKids_append,
      mapKids, kidsShape]
  · simp only [outline, outlineUnder, path, Zipper.under, List.map_append, List.map_cons,
      List.map_nil, List.reverse_append, List.reverse_cons, List.reverse_nil, List.nil_append,
      List.cons_append]

theorem crumb_outline (f : A → F B) (c : Crumb N A) (inner : F (Zipper N B))
    (k : Tree N Unit × List N) 
    (h : (fun y : Zipper N B => outline y) <$> inner = (fun _ : Zipper N B => k) <$> inner) :
    (fun y : Zipper N B => outline y) <$> traverseCrumb f c inner =
      (fun _ : Zipper N B => outlineUnder c.name (kidsShape c.before) k (kidsShape c.after)) <$>
        traverseCrumb f c inner := by
  have h1 := seq_fixed (kids_shape f c.after)
    ((fun (_ : B) b (z : Zipper N B) r => outlineUnder c.name (kidsShape b) (outline z) r) <$>
      f c.value <*> traverseKids f c.before <*> inner)
  have h2 := seq_fixed h
    ((fun (_ : B) b z (_ : List (N × Tree N B)) =>
      outlineUnder c.name (kidsShape b) z (kidsShape c.after)) <$>
      f c.value <*> traverseKids f c.before)
  have h3 := seq_fixed (kids_shape f c.before)
    ((fun (_ : B) b (_ : Zipper N B) (_ : List (N × Tree N B)) =>
      outlineUnder c.name b k (kidsShape c.after)) <$> f c.value)
  simp only [map_seq_nf, Functor.map_map, Function.comp_def] at h1 h2 h3
  simp only [traverseCrumb, map_seq_nf, Functor.map_map, Function.comp_def, outline_under]
  exact h1.trans (congrArg (· <*> traverseKids f c.after)
    (h2.trans (congrArg (· <*> inner) h3)))

theorem crumbs_outline (f : A → F B) (cs : List (Crumb N A)) (t : Tree N A)
    (ds : List (Crumb N A)) (inner : F (Zipper N B))
    (h : (fun y : Zipper N B => outline y) <$> inner =
      (fun _ : Zipper N B => outline (Zipper.mk t ds)) <$> inner) :
    (fun y : Zipper N B => outline y) <$> traverseCrumbs f cs inner =
      (fun _ : Zipper N B => outline (Zipper.mk t (ds ++ cs))) <$> traverseCrumbs f cs inner := by
  induction cs generalizing ds inner with
  | nil => simpa only [traverseCrumbs, List.append_nil] using h
  | cons c cs ih =>
    have h' := crumb_outline f c inner _ h
    have e : outlineUnder c.name (kidsShape c.before) (outline (Zipper.mk t ds))
        (kidsShape c.after) = outline (Zipper.mk t (ds ++ [c])) := by
      simp only [outline, outlineUnder, Tree.shape, path, kidsShape, List.map_append,
        List.map_cons, List.map_nil, List.reverse_append, List.reverse_cons, List.reverse_nil,
        List.nil_append, List.cons_append]
      have r : (Zipper.mk t (ds ++ [c])).root = plug c (Zipper.mk t ds).root := by
        simp only [root]
        clear h h' ih
        induction ds generalizing t with
        | nil => rfl
        | cons d ds ih => exact ih _
      simp only [r, plug, Tree.map, mapKids_append, mapKids]
    rw [e] at h'
    have := ih (ds ++ [c]) _ h'
    simpa only [traverseCrumbs, List.append_assoc, List.cons_append, List.nil_append] using this

theorem zipper_shape (f : A → F B) (z : Zipper N A) :
    (fun y : Zipper N B => outline y) <$> z.traverse f =
      (fun _ : Zipper N B => outline z) <$> z.traverse f := by
  refine crumbs_outline f z.crumbs z.focus [] _ ?_
  have h := seq_fixed (tree_shape f z.focus)
    (pure fun s => (s, ([] : List N)))
  simp only [map_pure, pure_seq] at h
  simp only [Functor.map_map]
  exact h

end Shape

theorem s19 : S19.{u, v, w} :=
  ⟨fun _ _ _ _ _ _ f t => tree_shape f t, fun _ _ _ _ _ _ f z => zipper_shape f z⟩

end Hodos

import Zipper.TraversalStatements
import Zipper.Comonad

/-! S14 and S17: the laws of `traverse`. -/

namespace Hodos
open Zipper

universe u v w x
variable {N : Type u} {A : Type v} {B C : Type u}

/-! A normal form for applicatives: one `<$>`, and then only `<*>`, to the left. -/

section NormalForm
variable {F : Type u → Type w} [Applicative F] [LawfulApplicative F] {X Y Z : Type u}

theorem map_seq_nf (h : Y → Z) (g : F (X → Y)) (a : F X) :
    h <$> (g <*> a) = (fun g => h ∘ g) <$> g <*> a := by
  rw [← pure_seq, seq_assoc, map_pure, pure_seq]

theorem seq_map_nf (g : F (Y → Z)) (h : X → Y) (a : F X) :
    g <*> (h <$> a) = (fun g => g ∘ h) <$> g <*> a := by
  rw [← pure_seq, seq_assoc, seq_pure, Functor.map_map]

theorem seq_seq_nf (g : F (Y → Z)) (h : F (X → Y)) (a : F X) :
    g <*> (h <*> a) = (fun g h => g ∘ h) <$> g <*> h <*> a := by
  rw [seq_assoc]

end NormalForm

instance {F : Type u → Type w} {G : Type x → Type u} [Applicative F] [LawfulApplicative F]
    [Applicative G] [LawfulApplicative G] : LawfulApplicative (Comp F G) where
  map_const := rfl
  id_map c := by simp [Functor.map]
  seqLeft_eq _ _ := rfl
  seqRight_eq _ _ := rfl
  pure_seq g c := by
    simp only [Seq.seq, Functor.map, pure]
    simp only [map_pure, pure_seq]
  map_pure g a := by
    simp only [Functor.map, pure]
    simp only [map_pure]
  seq_pure g a := by
    simp only [Seq.seq, Functor.map, pure]
    simp only [seq_pure, Functor.map_map]
  seq_assoc c g h := by
    simp only [Seq.seq, Functor.map]
    simp only [seq_seq_nf, seq_map_nf, map_seq_nf, Functor.map_map, Function.comp_def]
    rfl

theorem s14_comp_lawful : S14_comp_lawful.{u, w, x} := fun _ _ _ _ _ _ => inferInstance

instance {C : Type w} : LawfulApplicative (Collect.{u, w} C) where
  map_const := rfl
  id_map _ := rfl
  seqLeft_eq _ _ := rfl
  seqRight_eq _ _ := rfl
  pure_seq _ _ := by simp [Seq.seq, Functor.map, pure]
  map_pure _ _ := rfl
  seq_pure _ _ := by simp [Seq.seq, Functor.map, pure]
  seq_assoc _ _ _ := by simp [Seq.seq, Functor.map]

/-! Pure effects: S17, and with `Id` the identity law and `map`. -/

section Pure
variable {F : Type u → Type w} [Applicative F] [LawfulApplicative F]

mutual
theorem tree_traverse_pure (h : A → B) :
    (t : Tree N A) → t.traverse (fun a => (pure (h a) : F B)) = pure (t.map h)
  | .node a ks => by
    simp only [Tree.traverse, Tree.map, kids_traverse_pure h ks, map_pure, pure_seq]
theorem kids_traverse_pure (h : A → B) :
    (ks : List (N × Tree N A)) → traverseKids (fun a => (pure (h a) : F B)) ks = pure (mapKids h ks)
  | [] => rfl
  | (n, t) :: ks => by
    simp only [traverseKids, mapKids, tree_traverse_pure h t, kids_traverse_pure h ks, map_pure,
      pure_seq]
end

theorem crumbs_traverse_pure (h : A → B) (cs : List (Crumb N A)) (y : Zipper N B) :
    traverseCrumbs (fun a => (pure (h a) : F B)) cs (pure y) =
      pure ⟨y.focus, y.crumbs ++ cs.map fun c =>
        ⟨c.name, h c.value, mapKids h c.before, mapKids h c.after⟩⟩ := by
  induction cs generalizing y with
  | nil => simp [traverseCrumbs]
  | cons c cs ih =>
    simp only [traverseCrumbs, traverseCrumb, kids_traverse_pure, map_pure, pure_seq, ih,
      Zipper.under, List.map_cons, List.append_assoc, List.cons_append, List.nil_append]

theorem zipper_traverse_pure (h : A → B) (z : Zipper N A) :
    z.traverse (fun a => (pure (h a) : F B)) = pure (z.map h) := by
  simp only [Zipper.traverse, tree_traverse_pure, map_pure, crumbs_traverse_pure,
    List.nil_append, Zipper.map]

end Pure

mutual
theorem map_id_tree : (t : Tree N A) → t.map (fun a => a) = t
  | .node a ks => by simp only [Tree.map, map_id_kids ks]
theorem map_id_kids : (ks : List (N × Tree N A)) → mapKids (fun a => a) ks = ks
  | [] => rfl
  | (n, t) :: ks => by simp only [mapKids, map_id_tree t, map_id_kids ks]
end

theorem map_id_zipper (z : Zipper N A) : z.map (fun a => a) = z := by
  simp [Zipper.map, map_id_tree, map_id_kids]

/-! Naturality. -/

section Natural
variable {F : Type u → Type w} {G : Type u → Type x} [Applicative F] [LawfulApplicative F]
  [Applicative G] [LawfulApplicative G]

theorem Morphism.app_map (η : Morphism F G) {X Y : Type u} (g : X → Y) (a : F X) :
    η.app (g <$> a) = g <$> η.app a := by
  rw [← pure_seq, η.app_seq, η.app_pure, pure_seq]

mutual
theorem tree_natural (η : Morphism F G) (f : A → F B) :
    (t : Tree N A) → η.app (t.traverse f) = t.traverse fun a => η.app (f a)
  | .node a ks => by
    simp only [Tree.traverse, η.app_seq, η.app_map, kids_natural η f ks]
theorem kids_natural (η : Morphism F G) (f : A → F B) :
    (ks : List (N × Tree N A)) →
      η.app (traverseKids f ks) = traverseKids (fun a => η.app (f a)) ks
  | [] => by simp only [traverseKids, η.app_pure]
  | (n, t) :: ks => by
    simp only [traverseKids, η.app_seq, η.app_map, tree_natural η f t, kids_natural η f ks]
end

theorem crumbs_natural (η : Morphism F G) (f : A → F B) (cs : List (Crumb N A))
    (inner : F (Zipper N B)) :
    η.app (traverseCrumbs f cs inner) = traverseCrumbs (fun a => η.app (f a)) cs (η.app inner) := by
  induction cs generalizing inner with
  | nil => rfl
  | cons c cs ih =>
    simp only [traverseCrumbs, ih, traverseCrumb, η.app_seq, η.app_map, kids_natural]

theorem zipper_natural (η : Morphism F G) (f : A → F B) (z : Zipper N A) :
    η.app (z.traverse f) = z.traverse fun a => η.app (f a) := by
  simp only [Zipper.traverse, crumbs_natural, η.app_map, tree_natural]

end Natural

/-! Composition. -/

section Composition
variable {F : Type u → Type w} {G : Type u → Type u} [Applicative F] [Applicative G]

theorem comp_map {X Y : Type u} (g : X → Y) (c : Comp F G X) :
    g <$> c = ⟨(g <$> ·) <$> c.run⟩ := rfl
theorem comp_seq {X Y : Type u} (g : Comp F G (X → Y)) (c : Comp F G X) :
    g <*> c = ⟨(· <*> ·) <$> g.run <*> c.run⟩ := rfl
theorem comp_pure {X : Type u} (a : X) : (pure a : Comp F G X) = ⟨pure (pure a)⟩ := rfl

/-! Only the outer applicative has to be lawful. -/
variable [LawfulApplicative F]

mutual
theorem tree_comp (f : A → F B) (g : B → G C) : (t : Tree N A) →
    t.traverse (fun a => Comp.mk (g <$> f a)) = ⟨Tree.traverse g <$> t.traverse f⟩
  | .node a ks => by
    simp only [Tree.traverse, kids_comp f g ks, comp_map, comp_seq]
    simp only [seq_map_nf, map_seq_nf, Functor.map_map]
    rfl
theorem kids_comp (f : A → F B) (g : B → G C) : (ks : List (N × Tree N A)) →
    traverseKids (fun a => Comp.mk (g <$> f a)) ks = ⟨traverseKids g <$> traverseKids f ks⟩
  | [] => by simp only [traverseKids, comp_pure, map_pure]
  | (n, t) :: ks => by
    simp only [traverseKids, tree_comp f g t, kids_comp f g ks, comp_map, comp_seq]
    simp only [seq_map_nf, map_seq_nf, Functor.map_map]
    rfl
end

theorem crumbs_append {H : Type u → Type w} [Applicative H] (f : A → H B)
    (cs ds : List (Crumb N A)) (inner : H (Zipper N B)) :
    traverseCrumbs f (cs ++ ds) inner = traverseCrumbs f ds (traverseCrumbs f cs inner) := by
  induction cs generalizing inner with
  | nil => rfl
  | cons c cs ih => exact ih _

omit [Applicative F] [LawfulApplicative F] in
/-- One more crumb above `y`, traversed: the new crumb is the outermost. -/
theorem under_traverse (g : B → G C) (y : Zipper N B) (n : N) (a : B)
    (b r : List (N × Tree N B)) : (y.under ⟨n, a, b, r⟩).traverse g =
      traverseCrumb g ⟨n, a, b, r⟩ (y.traverse g) := by
  simp only [Zipper.traverse, Zipper.under, crumbs_append, traverseCrumbs]

theorem crumbs_comp (f : A → F B) (g : B → G C) (cs : List (Crumb N A))
    (inner : F (Zipper N B)) :
    traverseCrumbs (fun a => Comp.mk (g <$> f a)) cs ⟨Zipper.traverse g <$> inner⟩ =
      ⟨Zipper.traverse g <$> traverseCrumbs f cs inner⟩ := by
  induction cs generalizing inner with
  | nil => rfl
  | cons c cs ih =>
    simp only [traverseCrumbs]
    rw [← ih]
    congr 1
    simp only [traverseCrumb, kids_comp, comp_map, comp_seq]
    simp only [seq_map_nf, map_seq_nf, Functor.map_map, Function.comp_def, under_traverse,
      traverseCrumb]

theorem zipper_comp (f : A → F B) (g : B → G C) (z : Zipper N A) :
    z.traverse (fun a => Comp.mk (g <$> f a)) = ⟨Zipper.traverse g <$> z.traverse f⟩ := by
  rw [Zipper.traverse, Zipper.traverse, ← crumbs_comp, tree_comp, comp_map]
  simp only [Functor.map_map]
  rfl

end Composition

/-! `sequence`. No law of the applicative is needed. -/

section Sequence
variable {F : Type u → Type w} [Applicative F]

mutual
theorem tree_sequence (f : A → F B) : (t : Tree N A) → t.traverse f = (t.map f).traverse id
  | .node a ks => by simp only [Tree.traverse, Tree.map, kids_sequence f ks, id]
theorem kids_sequence (f : A → F B) : (ks : List (N × Tree N A)) →
    traverseKids f ks = traverseKids id (mapKids f ks)
  | [] => rfl
  | (n, t) :: ks => by
    simp only [traverseKids, mapKids, tree_sequence f t, kids_sequence f ks]
end

theorem crumbs_sequence (f : A → F B) (cs : List (Crumb N A)) (inner : F (Zipper N B)) :
    traverseCrumbs f cs inner = traverseCrumbs id (cs.map fun c =>
      ⟨c.name, f c.value, mapKids f c.before, mapKids f c.after⟩) inner := by
  induction cs generalizing inner with
  | nil => rfl
  | cons c cs ih =>
    simp only [traverseCrumbs, List.map_cons, ih, traverseCrumb, kids_sequence f, id]

theorem zipper_sequence (f : A → F B) (z : Zipper N A) : z.traverse f = (z.map f).sequence := by
  rw [Zipper.sequence, Zipper.traverse, Zipper.traverse, crumbs_sequence, tree_sequence]; rfl

end Sequence

theorem s14_tree : S14_tree.{u, v, w, x} := fun _ =>
  ⟨fun _ t => (tree_traverse_pure (F := Id) _ t).trans (congrArg pure (map_id_tree t)),
   fun _ _ _ _ _ _ _ _ _ f g t => tree_comp f g t,
   fun _ _ _ _ _ _ _ _ η f t => tree_natural η f t,
   fun _ _ h t => tree_traverse_pure (F := Id) h t,
   fun _ _ _ _ _ f t => tree_sequence f t⟩

theorem s14_zipper : S14_zipper.{u, v, w, x} := fun _ =>
  ⟨fun _ z => (zipper_traverse_pure (F := Id) _ z).trans (congrArg pure (map_id_zipper z)),
   fun _ _ _ _ _ _ _ _ _ f g z => zipper_comp f g z,
   fun _ _ _ _ _ _ _ _ η f z => zipper_natural η f z,
   fun _ _ h z => zipper_traverse_pure (F := Id) h z,
   fun _ _ _ _ _ f z => zipper_sequence f z⟩

theorem s14 : S14.{u, v, w, x} := ⟨s14_tree, s14_zipper⟩

theorem s17 : S17.{u, v, w} := by
  intro N A B F _ _ f h z hf
  obtain rfl : f = fun a => pure (h a) := funext hf
  refine ⟨zipper_traverse_pure h z, ?_, ?_⟩
  · simp only [map_eq_extend, Tree.shape, root_extend, shape_extendTree]
  · rw [map_eq_extend, path_extend]

end Hodos

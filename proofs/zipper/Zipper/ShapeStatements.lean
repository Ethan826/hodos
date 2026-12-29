import Zipper.Traversal

/-! The statement S19 of `statements.md`, before any proof. -/

namespace Hodos
open Zipper

universe u v w

def S19_tree : Prop := ∀ (N : Type u) (A : Type v) (B : Type u) (F : Type u → Type w)
    [Applicative F] [LawfulApplicative F] (f : A → F B) (t : Tree N A),
  (fun y : Tree N B => y.shape) <$> t.traverse f = (fun _ : Tree N B => t.shape) <$> t.traverse f

def S19_zipper : Prop := ∀ (N : Type u) (A : Type v) (B : Type u) (F : Type u → Type w)
    [Applicative F] [LawfulApplicative F] (f : A → F B) (z : Zipper N A),
  (fun y : Zipper N B => (y.root.shape, y.path)) <$> z.traverse f =
    (fun _ : Zipper N B => (z.root.shape, z.path)) <$> z.traverse f

def S19 : Prop := S19_tree.{u, v, w} ∧ S19_zipper.{u, v, w}

end Hodos

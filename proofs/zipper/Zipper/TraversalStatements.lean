import Zipper.Traversal

/-!
The statements S14 to S18 of `statements.md`, draft 3, before any proof. In
`S14_tree` and `S14_zipper` the parts are, in order: identity, composition,
naturality, `map`, and `sequence`.
-/

namespace Hodos
open Zipper

universe u v w x

def S14_tree : Prop := ∀ (N : Type u),
  (∀ (A : Type u) (t : Tree N A), t.traverse (F := Id) (fun a => pure a) = pure t) ∧
  (∀ (A : Type v) (B C : Type u) (F : Type u → Type w) (G : Type u → Type u)
      [Applicative F] [LawfulApplicative F] [Applicative G] [LawfulApplicative G]
      (f : A → F B) (g : B → G C) (t : Tree N A),
    t.traverse (fun a => Comp.mk (g <$> f a)) = ⟨Tree.traverse g <$> t.traverse f⟩) ∧
  (∀ (A : Type v) (B : Type u) (F : Type u → Type w) (G : Type u → Type x)
      [Applicative F] [LawfulApplicative F] [Applicative G] [LawfulApplicative G]
      (η : Morphism F G) (f : A → F B) (t : Tree N A),
    η.app (t.traverse f) = t.traverse fun a => η.app (f a)) ∧
  (∀ (A : Type v) (B : Type u) (h : A → B) (t : Tree N A),
    t.traverse (F := Id) (fun a => pure (h a)) = pure (t.map h)) ∧
  (∀ (A : Type v) (B : Type u) (F : Type u → Type w) [Applicative F] [LawfulApplicative F]
      (f : A → F B) (t : Tree N A),
    t.traverse f = (t.map f).sequence)

def S14_zipper : Prop := ∀ (N : Type u),
  (∀ (A : Type u) (z : Zipper N A), z.traverse (F := Id) (fun a => pure a) = pure z) ∧
  (∀ (A : Type v) (B C : Type u) (F : Type u → Type w) (G : Type u → Type u)
      [Applicative F] [LawfulApplicative F] [Applicative G] [LawfulApplicative G]
      (f : A → F B) (g : B → G C) (z : Zipper N A),
    z.traverse (fun a => Comp.mk (g <$> f a)) = ⟨Zipper.traverse g <$> z.traverse f⟩) ∧
  (∀ (A : Type v) (B : Type u) (F : Type u → Type w) (G : Type u → Type x)
      [Applicative F] [LawfulApplicative F] [Applicative G] [LawfulApplicative G]
      (η : Morphism F G) (f : A → F B) (z : Zipper N A),
    η.app (z.traverse f) = z.traverse fun a => η.app (f a)) ∧
  (∀ (A : Type v) (B : Type u) (h : A → B) (z : Zipper N A),
    z.traverse (F := Id) (fun a => pure (h a)) = pure (z.map h)) ∧
  (∀ (A : Type v) (B : Type u) (F : Type u → Type w) [Applicative F] [LawfulApplicative F]
      (f : A → F B) (z : Zipper N A),
    z.traverse f = (z.map f).sequence)

def S14 : Prop := S14_tree.{u, v, w, x} ∧ S14_zipper.{u, v, w, x}

/-- The composed applicative is lawful, so S14 speaks of it too. -/
def S14_comp_lawful : Prop := ∀ (F : Type u → Type w) (G : Type x → Type u)
  [Applicative F] [LawfulApplicative F] [Applicative G] [LawfulApplicative G],
  LawfulApplicative (Comp F G)

def S15 : Prop := ∀ (N : Type u) (A : Type v) (B : Type u) (F : Type u → Type w)
    [Applicative F] [LawfulApplicative F] (f : A → F B) (z : Zipper N A),
  root <$> z.traverse f = z.root.traverse f

/--
`ps` lists the positions of all entries, each once, in the order of the tree. In
`<` on lists, a list is less than what extends it, and else the first difference
decides. So an entry comes before those below it, and those in their order.
-/
def InOrder {N : Type u} {A : Type v} (t : Tree N A) (ps : List (List Nat)) : Prop :=
  ps.Pairwise (· < ·) ∧ ∀ is, is ∈ ps ↔ (followAt is ⟨t, []⟩).isSome

/-- The values of the entries at the positions `ps`. -/
def valuesAt {N : Type u} {A : Type v} (t : Tree N A) (ps : List (List Nat)) : List (Option A) :=
  ps.map fun is => (followAt is ⟨t, []⟩).map extract

def S16 : Prop := ∀ (N : Type u) (A : Type v) (B : Type u),
  (∀ t : Tree N A, ∃ ps, InOrder t ps ∧
    (t.traverse (B := B) collect).items.map some = valuesAt t ps) ∧
  (∀ z : Zipper N A, ∃ ps, InOrder z.root ps ∧
    (z.traverse (B := B) collect).items.map some = valuesAt z.root ps)

def S17 : Prop := ∀ (N : Type u) (A : Type v) (B : Type u) (F : Type u → Type w)
    [Applicative F] [LawfulApplicative F] (f : A → F B) (h : A → B) (z : Zipper N A),
  (∀ a, f a = pure (h a)) →
    z.traverse f = pure (z.map h) ∧
    (z.map h).root.shape = z.root.shape ∧ (z.map h).path = z.path

def S18 : Prop := ∀ (N : Type u) (A : Type v) (f g : A → A) (z : Zipper N A),
  edit id z = z ∧ edit g (edit f z) = edit (g ∘ f) z ∧
  extract (edit f z) = f (extract z) ∧
  (edit f z).path = z.path ∧ (edit f z).root.shape = z.root.shape ∧
  (z.WF → (edit f z).WF)

end Hodos

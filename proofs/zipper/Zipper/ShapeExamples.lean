import Zipper.Shape
import Zipper.TraversalExamples

/-! A witness for S19 with effects, and controls. -/

namespace Hodos.Examples
open Zipper

/-- `note` logs each value, so it is not pure, and the outline is the one of `numbered`. -/
theorem witness_s19 :
    ((outline <$> numbered.traverse note).run []).run =
      (outline numbered, [0, 1, 2, 3, 4, 5, 6, 7, 8]) ∧
    ((Tree.shape <$> numbered.root.traverse note).run []).run =
      (numbered.root.shape, [0, 1, 2, 3, 4, 5, 6, 7, 8]) := by decide

/-! Controls: the effects are those of `traverse`, in its order, and the result is not. -/

/-- Drops the first child of the focus. -/
def dropping {F : Type → Type} [Applicative F] (f : Nat → F Nat) (z : Z) : F Z :=
  (fun y => ⟨.node y.focus.value y.focus.children.tail, y.crumbs⟩) <$> z.traverse f
/-- Calls the focus `new`. -/
def misnaming {F : Type → Type} [Applicative F] (f : Nat → F Nat) (z : Z) : F Z :=
  (fun y => (rename .new y).getD y) <$> z.traverse f

theorem s19_not_dropping : outline <$> dropping (F := Except Nat) .ok numbered ≠
    (fun _ => outline numbered) <$> dropping (F := Except Nat) .ok numbered := by decide
theorem s19_not_misnaming : outline <$> misnaming (F := Except Nat) .ok numbered ≠
    (fun _ => outline numbered) <$> misnaming (F := Except Nat) .ok numbered := by decide
/-- S16 sees the effects only, so it lets both pass. -/
theorem s16_allows_dropping_misnaming :
    dropping (F := Collect Nat) collect numbered = ⟨[0, 1, 2, 3, 4, 5, 6, 7, 8]⟩ ∧
    misnaming (F := Collect Nat) collect numbered = ⟨[0, 1, 2, 3, 4, 5, 6, 7, 8]⟩ := by decide

/-! An applicative that is not lawful. -/

/-- A set of answers, where `<*>` forgets its arguments and allows every answer. -/
structure Loose (X : Type) where
  allows : X → Prop
instance : Applicative Loose where
  map g c := ⟨fun y => ∃ x, c.allows x ∧ g x = y⟩
  pure a := ⟨fun x => x = a⟩
  seq _ _ := ⟨fun _ => True⟩
theorem loose_not_lawful : ¬ LawfulApplicative Loose := by
  intro h
  have := congrArg (fun c => c.allows 1) (h.pure_seq (fun a : Nat => a) (pure 0))
  obtain ⟨x, hx, e⟩ := this.mp trivial
  have hx : x = 0 := hx
  exact absurd (hx.symm.trans e) (by decide)

def leafZ : Z := ⟨leaf 1, []⟩
def other : Z := ⟨.node 1 [(.src, leaf 2)], []⟩
theorem s19_needs_lawful : (outline <$> (leafZ.traverse fun a => (pure a : Loose Nat))) ≠
    (fun _ => outline leafZ) <$> leafZ.traverse fun a => (pure a : Loose Nat) := by
  intro h
  have := congrArg (fun c => c.allows (outline other)) h
  have e : outline leafZ = outline other := by
    obtain ⟨_, _, e⟩ := this.mp ⟨other, ⟨other.focus, trivial, rfl⟩, rfl⟩
    exact e
  revert e; decide
/-- An unlawful applicative need not break it: `Count` counts the same on both sides. -/
theorem s19_count : (outline <$> numbered.traverse fun a => (pure a : Count Nat)) =
    (fun _ => outline numbered) <$> numbered.traverse fun a => (pure a : Count Nat) := by decide

end Hodos.Examples

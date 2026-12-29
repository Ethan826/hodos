import Zipper.EditExact

/-!
S23 of `statements.md`: `insert`, `remove`, and `rename` are each a `replace` of
one node, so by S11 they leave every other entry alone.
-/

namespace Hodos
open Zipper

universe u v

/--
`insert` replaces the focus, and only its list of children grows. `remove` and
`rename` replace the parent `p`. In its list, only the entry of the focus goes
away or gets the other name.
-/
def S23 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (n : N) (t : Tree N A)
    (z y : Zipper N A),
  (insert n t z = some y →
    y = replace (.node (extract z) (z.focus.children ++ [(n, t)])) z) ∧
  (remove z = some y → ∃ (p : Zipper N A) (m : N) (before after : List (N × Tree N A)),
    up z = some p ∧ p.focus.children = before ++ (m, z.focus) :: after ∧
    y = replace (.node (extract p) (before ++ after)) p) ∧
  (rename n z = some y → ∃ (p : Zipper N A) (m : N) (before after : List (N × Tree N A)),
    up z = some p ∧ p.focus.children = before ++ (m, z.focus) :: after ∧
    y.focus = z.focus ∧
    up y = some (replace (.node (extract p) (before ++ (n, z.focus) :: after)) p))

theorem s23 : S23.{u, v} := by
  intro N A _ n t z y
  obtain ⟨foc, cs⟩ := z
  refine ⟨fun h => ?_, fun h => ?_, fun h => ?_⟩
  · simp only [Zipper.insert] at h
    split at h
    · cases h
    · exact (Option.some.inj h).symm
  · cases cs with
    | nil => cases h
    | cons c cs =>
      exact ⟨_, c.name, c.before, c.after, rfl, rfl, (Option.some.inj h).symm⟩
  · cases cs with
    | nil => cases h
    | cons c cs =>
      simp only [rename] at h
      split at h
      · cases h
      · cases Option.some.inj h
        exact ⟨_, c.name, c.before, c.after, rfl, rfl, rfl, rfl⟩

namespace Examples

theorem witness_s23 : (insert .new (leaf 9) atLib).isSome ∧ (remove atLib).isSome ∧
    (rename .new atLib).isSome := by decide

/-- Takes out the focus, and resets the value of the parent. -/
def removeAndReset (z : Z) : Option Z := (remove z).map (edit fun _ => 0)

/-- It keeps `WF`, as S12 asks, and S23 fails for it: the parent had the value 1. -/
theorem s23_not_reset :
    (removeAndReset atLib).map (fun y => decide y.WF) = some true ∧
    (removeAndReset atLib).map extract ≠ (up atLib).map extract := by decide

end Examples
end Hodos

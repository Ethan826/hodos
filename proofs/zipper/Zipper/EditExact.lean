import Zipper.Edit
import Zipper.TraversalStatements
import Zipper.TraversalExamples

/-!
S22 of `statements.md`: `edit` leaves every other entry alone. S18 does not say
so, because its outline has no values. `editAll` shows the difference.
-/

namespace Hodos
open Zipper

universe u v

/-- `edit` is a `replace`, so S11 speaks of it. The two later parts say it by path. -/
def S22 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (f : A → A) (z : Zipper N A),
  edit f z = replace (.node (f (extract z)) z.focus.children) z ∧
  (z.WF →
    (subtreeAt z.path (edit f z).root).map Tree.value = some (f (extract z)) ∧
    ∀ q, q ≠ z.path →
      (subtreeAt q (edit f z).root).map Tree.value = (subtreeAt q z.root).map Tree.value)

theorem s22 : S22.{u, v} := by
  intro N A _ f z
  refine ⟨rfl, fun wf => ?_⟩
  have new := s11 N A (.node (f (extract z)) z.focus.children) z wf
  have old := s11 N A z.focus z wf
  change _ ∧ (∀ r, subtreeAt (z.path ++ r) z.root = subtreeAt r z.focus) ∧ _ at old
  refine ⟨?_, fun q hq => ?_⟩
  · have h := new.2.1 []
    rw [List.append_nil] at h
    exact congrArg (Option.map Tree.value) h
  · by_cases below : z.path <+: q
    · obtain ⟨r, rfl⟩ := below
      refine (congrArg (Option.map Tree.value) (new.2.1 r)).trans ?_
      rw [old.2.1 r]
      cases r with
      | nil => exact absurd (List.append_nil _) hq
      | cons n r => rw [subtreeAt_cons, subtreeAt_cons]; rfl
    · by_cases above : q <+: z.path
      · have h := congrArg (Option.map Prod.fst) (new.2.2 q above hq).2
        rw [Option.map_map, Option.map_map] at h
        exact h
      · exact congrArg (Option.map Tree.value) (new.1 q below above)

namespace Examples

/-- Changes every value, and not only the one at the focus. -/
def editAll (f : Nat → Nat) (z : Z) : Z := z.map f

/-- Every part of S18 holds for `editAll` on this zipper. -/
theorem s18_allows_editAll :
    editAll id atLib = atLib ∧
    editAll (· * 2) (editAll (· + 5) atLib) = editAll ((· * 2) ∘ (· + 5)) atLib ∧
    extract (editAll (· + 5) atLib) = extract atLib + 5 ∧
    (editAll (· + 5) atLib).path = atLib.path ∧
    (editAll (· + 5) atLib).root.shape = atLib.root.shape ∧
    (editAll (· + 5) atLib).WF := by decide

/-- S22 fails for `editAll`, at a sibling of the folder above. -/
theorem s22_not_editAll :
    (subtreeAt [.docs] (editAll (· + 5) atLib).root).map Tree.value ≠
      (subtreeAt [.docs] atLib.root).map Tree.value := by decide

theorem witness_s22 : atLib.WF ∧ [Nm.docs] ≠ atLib.path ∧
    (subtreeAt [.docs] (edit (· + 5) atLib).root).map Tree.value = some 7 ∧
    (subtreeAt atLib.path (edit (· + 5) atLib).root).map Tree.value = some 7 := by decide

/-- Without `WF`, the path can lead to the other twin, whose value stays. -/
theorem s22_needs_wf :
    (subtreeAt twin.path (edit (· + 5) twin).root).map Tree.value ≠
      some (extract twin + 5) := by decide

end Examples
end Hodos

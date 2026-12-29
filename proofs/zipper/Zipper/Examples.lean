import Zipper.Comonad
import Zipper.Edit

/-!
Witnesses that satisfy the hypotheses of each statement, and controls that
fail when one hypothesis is left out. The kernel checks each one by `decide`.
-/

namespace Hodos.Examples
open Zipper

inductive Nm | src | lib | test | docs | new
deriving DecidableEq

abbrev T := Tree Nm Nat
abbrev Z := Hodos.Zipper Nm Nat

def leaf (v : Nat) : T := .node v []
def libTree : T := .node 2 [(.docs, leaf 3), (.test, leaf 4)]
def srcTree : T := .node 1 [(.docs, leaf 5), (.lib, libTree), (.test, leaf 6)]
/-- Four levels, with siblings on both sides of the way down. -/
def tree : T := .node 0 [(.docs, leaf 7), (.src, srcTree), (.test, leaf 8)]

/-- The place `src/lib`. -/
def atLib : Z := ⟨libTree,
  [⟨.lib, 1, [(.docs, leaf 5)], [(.test, leaf 6)]⟩,
   ⟨.src, 0, [(.docs, leaf 7)], [(.test, leaf 8)]⟩]⟩
def atSrc : Z := ⟨srcTree, [⟨.src, 0, [(.docs, leaf 7)], [(.test, leaf 8)]⟩]⟩
/-- The place `src/lib/test`. -/
def atTest : Z := ⟨leaf 4, ⟨.test, 2, [(.docs, leaf 3)], []⟩ :: atLib.crumbs⟩
/-- The place `docs`. -/
def atDocs : Z := ⟨leaf 7, [⟨.docs, 0, [], [(.src, srcTree), (.test, leaf 8)]⟩]⟩

theorem witness_wf : tree.WF ∧ atLib.WF ∧ atTest.WF ∧ atDocs.WF ∧
    atLib.root = tree ∧ atTest.root = tree ∧ atDocs.root = tree := by decide

theorem witness_s1_s3_s4 : down .test atLib = some atTest ∧ up atLib = some atSrc := by decide
theorem witness_s2 : up atLib = some atSrc ∧ atLib.path.getLast? = some .lib := by decide
theorem witness_s5 : follow [.src, .lib, .test] atLib.top = some atTest ∧
    follow [.src, .new, .test] atLib.top = none := by decide
/-- The ups of the second `Nav` stay inside the first, and then go beyond it. -/
theorem witness_s6b :
    (go ⟨1, [.docs]⟩ atLib).bind (go ⟨1, [.lib, .test]⟩) = some atTest ∧
    (go ⟨1, [.docs]⟩ atLib).bind (go ⟨2, [.docs]⟩) = some atDocs := by decide
theorem witness_s7 : (Nav.mk 3 [Nm.docs]).Canonical atTest ∧
    go ⟨3, [.docs]⟩ atTest = some atDocs := by decide
/-- Two names cancel, and the third does not. -/
theorem witness_s7b : go ⟨3, [.src, .lib, .docs]⟩ atTest = go ⟨1, [.docs]⟩ atTest ∧
    (go ⟨1, [.docs]⟩ atTest).isSome ∧
    reduce atTest ⟨3, [.src, .lib, .docs]⟩ = ⟨1, [.docs]⟩ := by decide

/-- What `extend` is given here: the path, the value, and the values one step down. -/
def view (z : Z) : List Nm × Nat × List Nat :=
  (z.path, z.focus.value, z.focus.children.map fun p => p.2.value)
theorem witness_s8 : (focusAt [.src] (extend view atLib)).map extract =
      some ([.src], 1, [5, 2, 6]) ∧
    (focusAt [.src, .lib, .docs] (extend view atLib)).map extract =
      some ([.src, .lib, .docs], 3, []) ∧
    (focusAt [.test] (extend view atLib)).map extract = some ([.test], 8, []) := by decide
/-- This `extend` is no `map`: two entries with one value get two values. -/
theorem witness_s9 :
    let z : Z := ⟨.node 0 [(.src, leaf 0)], []⟩
    (focusAt [] z).map extract = (focusAt [.src] z).map extract ∧
    (focusAt [] (extend view z)).map extract ≠ (focusAt [.src] (extend view z)).map extract := by
  decide
theorem witness_s11 : ¬ atLib.path <+: [.src, .docs] ∧ ¬ [.src, .docs] <+: atLib.path ∧
    subtreeAt [.src, .docs] atLib.root = some (leaf 5) ∧
    [Nm.src] <+: atLib.path ∧ [Nm.src] ≠ atLib.path ∧
    subtreeAt [.src, .lib, .new] (replace (.node 9 [(.new, leaf 10)]) atLib).root =
      some (leaf 10) := by decide
theorem witness_s12_s13 : (leaf 9).WF ∧ (insert .new (leaf 9) atLib).isSome ∧
    (remove atLib).isSome ∧ (rename .new atLib).isSome ∧
    insert .docs (leaf 9) atLib = none ∧ rename .docs atLib = none ∧
    rename .lib atLib = some atLib ∧ remove atLib.top = none ∧
    rename .new atLib.top = none := by decide

/-! Controls. `twin` is the second of two siblings with one name. -/

def twin : Z := ⟨.node 2 [(.lib, leaf 3)], [⟨.src, 0, [(.src, leaf 1)], []⟩]⟩
def firstTwin : Z := ⟨leaf 1, [⟨.src, 0, [], [(.src, .node 2 [(.lib, leaf 3)])]⟩]⟩
def underTwin : Z := ⟨leaf 3, ⟨.lib, 2, [], []⟩ :: twin.crumbs⟩

theorem twin_not_wf : ¬ twin.WF ∧ ¬ underTwin.WF := by decide

theorem s2_needs_wf : up twin = some twin.top ∧ twin.path.getLast? = some .src ∧
    down .src twin.top ≠ some twin := by decide
theorem s2_needs_name : up atLib = some atSrc ∧ down .docs atSrc ≠ some atLib := by decide

theorem s6c_witness : go ⟨0, [.new]⟩ atLib = none ∧
    (Nav.mk 0 [Nm.new]).mul ⟨1, []⟩ = Nav.one ∧ go Nav.one atLib = some atLib := by decide

/-- Without `WF`, two places with the same root may have no `Nav` between them. -/
theorem s7_needs_wf : firstTwin.root = twin.root ∧ ∀ a, go a firstTwin ≠ some twin := by
  refine ⟨by decide, ?_⟩
  rintro ⟨k, xs⟩ h
  obtain ⟨hk, hp⟩ := go_path h
  match k, hk with
  | 0, _ =>
    have e : xs = [] := by simpa [path, firstTwin, twin] using hp
    subst e
    revert h; decide
  | 1, _ =>
    have e : xs = [.src] := by simpa [path, firstTwin, twin] using hp.symm
    subst e
    revert h; decide
theorem s7_needs_root (a : Nav Nm) : go a atLib ≠ some (replace (leaf 9) atLib) := by
  intro h
  have e := go_root h
  revert e; decide
theorem s7_needs_canonical : go ⟨0, []⟩ atLib = some atLib ∧ go ⟨1, [.lib]⟩ atLib = some atLib ∧
    ¬ (Nav.mk 1 [Nm.lib]).Canonical atLib := by decide

/-- Without `WF`, the name that the last `up` left may lead to another place. -/
theorem s7b_needs_wf : go ⟨1, [.src]⟩ twin = some firstTwin ∧
    go (reduce twin ⟨1, [.src]⟩) twin = some twin ∧ twin ≠ firstTwin := by decide
/-- `·` alone does not keep `Nav`s canonical. -/
theorem s7b_needs_reduce : (Nav.mk 1 []).Canonical atLib ∧ (Nav.mk 0 [Nm.lib]).Canonical atSrc ∧
    ¬ ((Nav.mk 1 []).mul ⟨0, [Nm.lib]⟩).Canonical atLib ∧
    reduce atLib ((Nav.mk 1 []).mul ⟨0, [Nm.lib]⟩) = Nav.one := by decide

theorem s8_reach_needs_wf : focusAt twin.path twin ≠ some twin := by decide
/-- Without `WF`, `extend f z` need not have `f z` at the path of `z`. -/
theorem s8_twin : (focusAt twin.path (extend view twin)).map extract ≠ some (view twin) := by
  decide

theorem s11_needs_wf :
    subtreeAt twin.path (replace (leaf 9) twin).root ≠ subtreeAt [] (leaf 9) := by decide
theorem s11_ancestor_needs_wf :
    let z : Z := ⟨leaf 4, ⟨.docs, 3, [], []⟩ :: underTwin.crumbs⟩
    [.src, .lib] <+: z.path ∧ [.src, .lib] ≠ z.path ∧ subtreeAt [.src, .lib] z.root = none := by
  decide
/-- The first part needs both conditions on `q`: at the focus, and at an ancestor. -/
theorem s11_needs_apart :
    subtreeAt atLib.path (replace (leaf 9) atLib).root ≠ subtreeAt atLib.path atLib.root ∧
    subtreeAt [.src] (replace (leaf 9) atLib).root ≠ subtreeAt [.src] atLib.root := by decide
theorem s11_needs_proper :
    (subtreeAt atLib.path (replace (leaf 9) atLib).root).map Tree.label ≠
      (subtreeAt atLib.path atLib.root).map Tree.label := by decide

/-- `none` counts as well formed here, so each part speaks of a success. -/
def resultWF (y : Option Z) : Bool := y.all fun z => z.WF
theorem s12_needs_wf : resultWF (insert .new (leaf 9) twin) = false ∧
    resultWF (remove underTwin) = false ∧ resultWF (rename .new underTwin) = false ∧
    ¬ (replace (leaf 9) twin).WF := by decide
theorem s12_needs_wf_t : ¬ (replace twin.root atLib).WF ∧
    resultWF (insert .new twin.root atLib) = false := by decide
/-- An `insert` that did not look at the names would break S13. -/
theorem s13_needs_free_name :
    let y : Z := ⟨.node 2 (libTree.children ++ [(.docs, leaf 9)]), atLib.crumbs⟩
    (down .docs y).bind remove ≠ some atLib := by decide

end Hodos.Examples

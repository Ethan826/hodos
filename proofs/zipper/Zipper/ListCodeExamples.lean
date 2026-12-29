import Zipper.ListCodeRebuild
import Zipper.CodeExamples

/-! Witnesses for S24, S25, and S26, controls, and wrong variants of the code. -/

namespace Hodos.ListCode.Examples
open Zipper Hodos.Examples

/-! ## S24 -/

/-- Gives 0, 1, 2, and so on, and stops at `size`. -/
def countTo (size n : Nat) : Option (Nat × Nat) := if n < size then some (n, n + 1) else none
def endless (n : Nat) : Option (Nat × Nat) := some (n, n + 1)

/-- The end comes inside the run, at its last step but one, and just after it. -/
theorem witness_s24 : doubled 3 (countTo 5) 0 = ⟨[0, 1, 2, 3, 4], none⟩ ∧
    (loop (countTo 5) 6 0).next = none ∧ 6 ≤ 2 ^ 3 ∧ unfold 3 (countTo 5) 0 = [0, 1, 2, 3, 4] ∧
    doubled 2 (countTo 3) 0 = ⟨[0, 1, 2], none⟩ ∧
    doubled 2 (countTo 4) 0 = ⟨[0, 1, 2, 3], some 4⟩ := by decide
theorem witness_s24_all : Gives (countTo 4) 0 [0, 1, 2, 3] ∧
    unfold 2 (countTo 4) 0 = [0, 1, 2, 3] :=
  ⟨.more rfl (.more rfl (.more rfl (.more rfl (.stop rfl)))), by decide⟩
/-- One item more than `2 ^ k` is lost, and `unfold` gives no sign of it. -/
theorem s24_needs_enough : (loop (countTo 5) 6 0).next = none ∧
    unfold 2 (countTo 5) 0 = [0, 1, 2, 3] ∧
    (loop (countTo 5) 6 0).items = [0, 1, 2, 3, 4] := by decide
theorem s24_needs_end : 1 ≤ 2 ^ 2 ∧ (loop endless 1 0).items = [0] ∧
    unfold 2 endless 0 = [0, 1, 2, 3] := by decide
/-- Where the steps do not give a list, `unfold` still gives one. -/
theorem s24_all_needs_gives : ¬ Gives endless 0 [] ∧ unfold 2 endless 0 ≠ [] := by
  refine ⟨fun h => ?_, by decide⟩
  cases h with
  | stop h => cases h

/-- It counts each `bind`, so it sees how a computation is nested. -/
structure Tally (X : Type) where
  value : X
  binds : Nat
deriving DecidableEq
instance : Monad Tally where
  pure a := ⟨a, 0⟩
  bind x f := ⟨(f x.value).value, x.binds + (f x.value).binds + 1⟩
theorem s24_effects_needs_lawful :
    doubledM.{0, 0} (m := Tally) 2 (fun n => pure (countTo 5 n)) 0 ≠
      loopM.{0, 0} (m := Tally) (fun n => pure (countTo 5 n)) (2 ^ 2) 0 := by decide

/-- A wrong `twice`, which forgets the state after the second half. -/
def twiceForgetful {A B : Type} (run : B → Run A B) (state : B) : Run A B :=
  ⟨(twice run state).items, none⟩
/-- The items are right after one doubling. The state is not, and the next doubling shows it. -/
theorem s24_not_forgetful :
    (twiceForgetful (once (countTo 5)) 0).items = (loop (countTo 5) 2 0).items ∧
    twiceForgetful (once (countTo 5)) 0 ≠ loop (countTo 5) 2 0 ∧
    (twiceForgetful (twiceForgetful (once (countTo 5))) 0).items = [0, 1] := by decide

/-- A wrong `twice`, which runs the second half even after the end, and throws it away. -/
def twiceEager {A B : Type} {m : Type → Type} [Monad m] (run : B → m (Run A B)) (state : B) :
    m (Run A B) := do
  let first ← run state
  let second ← run (first.next.getD state)
  match first.next with
  | none => pure first
  | some _ => pure ⟨first.items ++ second.items, second.next⟩
/-- Without effects, it is `twice`. So S24 cannot see it. -/
theorem s24_allows_eager {A B : Type} (run : B → Run A B) (state : B) :
    (twiceEager (m := Id) (fun state => pure (run state)) state).run = twice run state := by
  simp only [twiceEager, twice, pure_bind]
  cases (run state).next <;> rfl
def countLogged (size n : Nat) : StateM (List Nat) (Option (Nat × Nat)) :=
  fun log => (countTo size n, log ++ [n])
/-- `S24_effects` sees the call too many. -/
theorem s24_effects_not_eager :
    (twiceEager (onceM.{0, 0} (countLogged 0)) 0).run [] = (⟨[], none⟩, [0, 0]) ∧
    (loopM.{0, 0} (countLogged 0) 2 0).run [] = (⟨[], none⟩, [0]) := ⟨rfl, rfl⟩

/-! ## S25 -/

/-- Fails for 7 and for 9. -/
def check (a : Nat) : Except Nat Nat := if a = 7 ∨ a = 9 then .error a else .ok (a + 1)
instance : DecidableEq (Except Nat (List Nat)) := fun
  | .ok a, .ok b => decidable_of_iff (a = b) (by simp)
  | .error a, .error b => decidable_of_iff (a = b) (by simp)
  | .ok _, .error _ => isFalse (by simp)
  | .error _, .ok _ => isFalse (by simp)

theorem witness_s25 : traverseResults 3 check [5, 6, 7, 8, 9] = .error 7 ∧
    called 3 check [5, 6, 7, 8, 9] = [5, 6, 7] ∧
    traverseResults 2 check [1, 2, 3, 4] = .ok [2, 3, 4, 5] ∧
    called 2 check [1, 2, 3, 4] = [1, 2, 3, 4] := by decide
/-- Past `2 ^ k` items, the failure of the fifth is missed, and its step is not called. -/
theorem s25_needs_length : traverseResults 2 check [1, 2, 3, 4, 9] = .ok [2, 3, 4, 5] ∧
    traverseList check [1, 2, 3, 4, 9] = .error 9 ∧
    called 2 check [1, 2, 3, 4, 9] = [1, 2, 3, 4] := by decide
theorem s25_exact_needs_lawful :
    (traverseResultsM (m := Tally) 1 (fun a => pure (check a)) [1, 2]).binds ≠
      (traverseList (F := ExceptT Nat Tally) (fun a => ExceptT.mk (pure (check a)))
        [1, 2]).run.binds := by decide

/-- A wrong `takeNext`, which does not look at `hasFailed`. -/
def takeNextAnyway {m : Type → Type} [Monad m] (step : Nat → m (Except Nat Nat))
    (items : List Nat) (at_ : Progress) : m (Option (Except Nat Nat × Progress)) :=
  takeNext step items { at_ with hasFailed := false }
def resultsAnyway (k : Nat) (items : List Nat) : Except Nat (List Nat) × List Nat :=
  let run := (unfoldM.{0, 0} k (takeNextAnyway (logged check) items) ⟨0, false⟩).run []
  (all run.1, run.2)
/-- The value is right, since `all` gives the first failure. The calls after it are not. -/
theorem s25_not_anyway :
    (resultsAnyway 3 [5, 6, 7, 8, 9]).1 = traverseResults 3 check [5, 6, 7, 8, 9] ∧
    (resultsAnyway 3 [5, 6, 7, 8, 9]).2 = [5, 6, 7, 8, 9] ∧
    called 3 check [5, 6, 7, 8, 9] = [5, 6, 7] := by decide

/-! ## S26 -/

/-- Below the top, the focus has siblings on both sides, and `view` sees the way to it. -/
theorem witness_s26 : atLib.root.size ≤ 2 ^ 4 ∧ atLib.crumbs.length = 2 ∧
    extend 4 view atLib = Zipper.extend view atLib ∧
    map 4 (· + 5) atLib = Zipper.map (· + 5) atLib ∧
    rebuildStrict 4 (fun stop => some (view stop.zipper)) atLib =
      some (extend 4 view atLib) := by decide
theorem witness_s26_itemAt : numbered.root.size = 9 ∧
    fill 4 numbered [0, 1, 2, 3, 4, 5, 6, 7, 8] = numbered.map some ∧
    rebuildStrict 4 (fun stop => [0, 1, 2, 3, 4, 5, 6, 7, 8][stop.order]?) numbered =
      some numbered := by decide

/-- What each lookup gives when it misses: `none`, a shorter list, and the same zipper. -/
theorem misses : [5, 6][2]? = none ∧ slice [5, 6, 7] 1 5 = [6, 7] ∧
    slice [5, 6, 7] 4 5 = [] ∧ enterAgain 3 atLib = atLib ∧
    sliceStrict [5, 6, 7] 1 5 = none ∧ enter 3 atLib = none := by decide

/-- A top with three entries below it, and room for two. -/
def wide : Z := ⟨.node 1 [(.docs, leaf 2), (.lib, leaf 3), (.test, leaf 4)], []⟩
/-- An entry below each entry, and the focus at the lowest one. -/
def deep : Z := ⟨leaf 4, [⟨.docs, 3, [], []⟩, ⟨.lib, 2, [], []⟩, ⟨.src, 1, [], []⟩]⟩
/-- Without enough doublings, entries are lost, or the focus is another one. -/
theorem s26_needs_size : wide.root.size = 4 ∧
    extend 1 extract wide = ⟨.node 1 [(.docs, leaf 2), (.lib, leaf 3)], []⟩ ∧
    extend 1 extract deep ≠ deep ∧ map 1 (fun a => a) deep ≠ deep := by decide
/-- There a lookup misses too: an entry of the lowest level that is left lacks the one below it. -/
theorem s26_lookups_needs_size : deep.top.root.size = 4 ∧
    rebuildStrict 1 (fun stop => some stop.zipper.extract) deep.top = none ∧
    (rebuild 1 (fun stop => stop.zipper.extract) deep.top).root.size = 3 := by decide
/-- One value too few: the last entry in reading order has none. -/
theorem s26_itemAt_needs_length :
    rebuildStrict 4 (fun stop => [0, 1, 2, 3, 4, 5, 6, 7][stop.order]?) numbered = none ∧
    (focusAt [.test] (fill 4 numbered [0, 1, 2, 3, 4, 5, 6, 7])).map extract = some none := by
  decide

/-- A wrong `rebuild`, whose stops hold the tree and not the way to it. -/
def extendBlind {C : Type} (k : Nat) (f : Z → C) (z : Z) : Hodos.Zipper Nm C :=
  rebuild k (fun stop => f ⟨stop.zipper.focus, []⟩) z
/-- A statement about `map` alone accepts it. -/
theorem s26_map_allows_blind (k : Nat) (f : Nat → Nat) (z : Z) (h : z.root.size ≤ 2 ^ k) :
    extendBlind k (fun here => f here.extract) z = Zipper.map f z :=
  (s26_model Nm Nat Nat z k h).2 f
theorem s26_not_blind : extendBlind 4 view atLib ≠ Zipper.extend view atLib := by decide

/-- A wrong `within`, which leaves out the entries after the focus. -/
def withinShort (above : Z) (entry : Nm × T) (position : Nat) : Z :=
  ⟨entry.2, ⟨entry.1, above.focus.value, above.focus.children.take position, []⟩ :: above.crumbs⟩
/-- Its path, its focus, and `up` for the last entry are right, but not the tree around it. -/
theorem s26_not_short : (withinShort atSrc (.lib, libTree) 1).path = atLib.path ∧
    (withinShort atSrc (.lib, libTree) 1).focus = atLib.focus ∧
    within atSrc (.lib, libTree) 1 = atLib ∧
    (withinShort atSrc (.lib, libTree) 1).root ≠ atLib.root := by decide

end Hodos.ListCode.Examples

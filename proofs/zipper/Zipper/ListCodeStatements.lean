import Zipper.ListCode

/-!
The statements S24, S25, and S26 of `statements-new.md`, before any proof. A name
that goes on after the number is not in that file, except for the parts of one.
-/

namespace Hodos.ListCode
open Zipper

universe u v w

/--
`k` doublings are the loop of `2 ^ k` steps: its items, and the state after it. If
the loop meets the end within `2 ^ k` steps, `unfold` gives its items.
-/
def S24 : Prop := ∀ (A : Type u) (B : Type v) (step : B → Option (A × B)) (k : Nat) (state : B),
  doubled k step state = loop step (2 ^ k) state ∧
  ∀ n, n ≤ 2 ^ k → (loop step n state).next = none →
    unfold k step state = (loop step n state).items

/--
The end of the steps, without a number of steps. `unfold` gives the first `2 ^ k`
items, so all of them if there are at most `2 ^ k`. The step that meets the end
does not count: a list of exactly `2 ^ k` items is complete.
-/
def S24_all : Prop := ∀ (A : Type u) (B : Type v) (step : B → Option (A × B)) (k : Nat)
    (state : B) (items : List A), Gives step state items →
  unfold k step state = items.take (2 ^ k) ∧
  (items.length ≤ 2 ^ k → unfold k step state = items)

/-- The step is called for the same states, in the same order, as in the loop. -/
def S24_effects : Prop := ∀ (A : Type (max u v)) (B : Type v) (m : Type (max u v) → Type w)
    [Monad m] [LawfulMonad m] (step : B → m (Option (A × B))) (k : Nat) (state : B),
  doubledM.{u, v, w} k step state = loopM.{u, v, w} step (2 ^ k) state

/-- The value: the traversal in `Except`, which gives the first failure. -/
def S25_value : Prop := ∀ (A : Type v) (B E : Type u) (step : A → Except E B) (items : List A)
    (k : Nat), items.length ≤ 2 ^ k →
  traverseResults k step items = traverseList step items

/-- The calls: all items without a failure, and else up to and with the first that fails. -/
def S25_called : Prop := ∀ (A B E : Type u) (step : A → Except E B) (items : List A) (k : Nat),
  items.length ≤ 2 ^ k →
  (∀ values, traverseResults k step items = .ok values → called k step items = items) ∧
  (∀ e, traverseResults k step items = .error e → ∃ before item after,
    items = before ++ item :: after ∧ (∀ a ∈ before, ∃ b, step a = .ok b) ∧
    step item = .error e ∧ called k step items = before ++ [item])

def S25 : Prop := S25_value.{u, v} ∧ S25_called.{u}

/--
For any length, and with the effects of the step: what the code does is the
traversal of the first `2 ^ k` items, for the applicative of `ExceptT E m`.
-/
def S25_exact : Prop := ∀ (A : Type v) (B E : Type u) (m : Type u → Type w) [Monad m]
    [LawfulMonad m] (step : A → m (Except E B)) (items : List A) (k : Nat),
  traverseResultsM k step items =
    (traverseList (F := ExceptT E m) (fun a => ExceptT.mk (step a)) (items.take (2 ^ k))).run

/-- The code's `extend` and `map` are those of the model. -/
def S26_model : Prop := ∀ (N : Type u) (A : Type v) (C : Type w) (z : Zipper N A) (k : Nat),
  z.root.size ≤ 2 ^ k →
  (∀ f : Zipper N A → C, extend k f z = Zipper.extend f z) ∧
  (∀ f : A → C, map k f z = Zipper.map f z)

/--
No lookup misses. `slice` and `enterAgain` never do. A `valueAt` that has a value
for every number below the size of the tree does not either.
-/
def S26_lookups : Prop := ∀ (N : Type u) (A : Type v) (C : Type w) (z : Zipper N A) (k : Nat)
    (valueAt : Stop N A → Option C) (value : Stop N A → C), z.root.size ≤ 2 ^ k →
  (∀ stop, stop.order < z.root.size → valueAt stop = some (value stop)) →
  rebuildStrict k valueAt z = some (rebuild k value z)

/-- `itemAt` in `fill`: with a value for each entry, each read finds one. -/
def S26_itemAt : Prop := ∀ (N : Type u) (A : Type v) (C : Type w) (z : Zipper N A) (k : Nat)
    (values : List C), z.root.size ≤ 2 ^ k → z.root.size ≤ values.length →
  ∃ y, rebuildStrict k (fun stop => values[stop.order]?) z = some y ∧
    fill k z values = y.map some

def S26 : Prop := S26_model.{u, v, w} ∧ S26_lookups.{u, v, w} ∧ S26_itemAt.{u, v, w}

/-- With zippers at the stops, `valuesOf` and `fill` are what S20 speaks of. -/
def S26_S20 : Prop := ∀ (N : Type u) (A : Type v) (C : Type u) (z : Zipper N A) (k : Nat),
  z.root.size ≤ 2 ^ k →
  valuesOf k z = Hodos.valuesOf (2 ^ k) z.root ∧
  ∀ values : List C, fill k z values = Zipper.fill (2 ^ k) z values

end Hodos.ListCode

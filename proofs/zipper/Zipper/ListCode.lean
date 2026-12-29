import Zipper.CodeFill

/-!
The algorithms of `unfold.ts`, `traverse-results.ts`, `zipper-rebuild.ts`, and
`zipper-extend.ts`, step by step. `k` stands for `doublings`, which is 32 in the
code. The zippers are those of the model.
-/

namespace Hodos.ListCode
open Zipper

universe u v w x

/-! ## `unfold.ts` -/

/-- `Run`: what a series of steps gave, and the state after it, if it can go on. -/
structure Run (A : Type u) (B : Type v) where
  items : List A
  next : Option B
deriving DecidableEq

section Unfold
variable {A : Type u} {B : Type v}

/-- `once`: a run of at most one step. -/
def once (step : B → Option (A × B)) (state : B) : Run A B :=
  match step state with
  | none => ⟨[], none⟩
  | some (item, next) => ⟨[item], some next⟩

/-- `twice`: a run, and then another one if the first can go on. -/
def twice (run : B → Run A B) (state : B) : Run A B :=
  let first := run state
  match first.next with
  | none => first
  | some middle =>
    let second := run middle
    ⟨first.items ++ second.items, second.next⟩

/-- The `reduce` over an array of the length `k`, whose items nobody reads. -/
def doubled (k : Nat) (step : B → Option (A × B)) : B → Run A B :=
  (List.replicate k ()).foldl (fun run _ => twice run) (once step)

def unfold (k : Nat) (step : B → Option (A × B)) (state : B) : List A :=
  (doubled k step state).items

/-- The loop: at most `n` steps, one after another, up to the first `none`. -/
def loop (step : B → Option (A × B)) : Nat → B → Run A B
  | 0, state => ⟨[], some state⟩
  | n + 1, state =>
    match step state with
    | none => ⟨[], none⟩
    | some (item, next) => ⟨item :: (loop step n next).items, (loop step n next).next⟩

/-- The steps from `state` stop by themselves, and `items` is all that they give. -/
inductive Gives (step : B → Option (A × B)) : B → List A → Prop
  | stop {state} : step state = none → Gives step state []
  | more {state item next items} :
      step state = some (item, next) → Gives step next items → Gives step state (item :: items)

end Unfold

/-!
The same functions for a step that runs in a monad. The order and the number of
the calls of a step are effects, so statements about them need this form.
-/

section UnfoldM
variable {A : Type (max u v)} {B : Type v} {m : Type (max u v) → Type w} [Monad m]

def onceM (step : B → m (Option (A × B))) (state : B) : m (Run A B) := do
  match ← step state with
  | none => pure ⟨[], none⟩
  | some (item, next) => pure ⟨[item], some next⟩

def twiceM (run : B → m (Run A B)) (state : B) : m (Run A B) := do
  let first ← run state
  match first.next with
  | none => pure first
  | some middle => do
    let second ← run middle
    pure ⟨first.items ++ second.items, second.next⟩

def doubledM (k : Nat) (step : B → m (Option (A × B))) : B → m (Run A B) :=
  (List.replicate k ()).foldl (fun run _ => twiceM run) (onceM step)

def unfoldM (k : Nat) (step : B → m (Option (A × B))) (state : B) : m (List A) := do
  let run ← doubledM k step state
  pure run.items

def loopM (step : B → m (Option (A × B))) : Nat → B → m (Run A B)
  | 0, state => pure ⟨[], some state⟩
  | n + 1, state => do
    match ← step state with
    | none => pure ⟨[], none⟩
    | some (item, next) => do
      let rest ← loopM step n next
      pure ⟨item :: rest.items, rest.next⟩

end UnfoldM

/-! ## `traverse-results.ts`, with `all` of `result.ts` -/

section Results
variable {A : Type v} {B E : Type u}

/-- `getFailure` -/
def failureOf : Except E B → Option E
  | .ok _ => none
  | .error e => some e

/-- `isSuccess` and `successOf` -/
def successOf : Except E B → Option B
  | .ok b => some b
  | .error _ => none

/-- `all`: it looks at every result, and gives the first failure or all values. -/
def all (results : List (Except E B)) : Except E (List B) :=
  match (results.map failureOf).findSome? id with
  | some e => .error e
  | none => .ok (results.filterMap successOf)

structure Progress where
  position : Nat
  hasFailed : Bool
deriving DecidableEq

def withNext (result : Except E B) (position : Nat) : Except E B × Progress :=
  (result, ⟨position + 1, (failureOf result).isSome⟩)

/-- `takeNext`. The test before `itemAt` proves here that there is an item. -/
def takeNext {m : Type u → Type w} [Monad m] (step : A → m (Except E B)) (items : List A)
    (at_ : Progress) : m (Option (Except E B × Progress)) :=
  if h : at_.hasFailed = true ∨ items.length ≤ at_.position then pure none
  else do
    let result ← step (items[at_.position]'(by simp only [not_or] at h; omega))
    pure (some (withNext result at_.position))

/-- `traverseResults`, for a step whose calls are effects of `m`. -/
def traverseResultsM {m : Type u → Type w} [Monad m] (k : Nat) (step : A → m (Except E B))
    (items : List A) : m (Except E (List B)) := do
  let results ← unfoldM.{u, 0} k (takeNext step items) ⟨0, false⟩
  pure (all results)

/-- `traverseResults`, for a step that only gives a result. -/
def traverseResults (k : Nat) (step : A → Except E B) (items : List A) : Except E (List B) :=
  (traverseResultsM (m := Id) k (fun a => pure (step a)) items).run

end Results

/-- A step that also writes down the item that it is called for. -/
def logged {A B E : Type u} (step : A → Except E B) (item : A) : StateM (List A) (Except E B) :=
  fun log => (step item, log ++ [item])

/-- The items for which `traverseResults` calls the step, in the order of the calls. -/
def called {A B E : Type u} (k : Nat) (step : A → Except E B) (items : List A) : List A :=
  ((traverseResultsM k (logged step) items).run []).2

/-! ## `zipper.ts`, as far as `rebuild` needs it -/

variable {N : Type u} {A : Type v} {C : Type w}

/-- `within`: the zipper at an entry of the focus of `above`. -/
def within (above : Zipper N A) (entry : N × Tree N A) (position : Nat) : Zipper N A :=
  ⟨entry.2, ⟨entry.1, above.focus.value, above.focus.children.take position,
    above.focus.children.drop (position + 1)⟩ :: above.crumbs⟩

/-- `enter`, which gives `none` if there is no entry at the index. -/
def enter (position : Nat) (above : Zipper N A) : Option (Zipper N A) :=
  (above.focus.children[position]?).map fun entry => within above entry position

/-- `top`: up as long as it goes, and then the last zipper, or this one if there is none. -/
def top (k : Nat) (z : Zipper N A) : Zipper N A :=
  ((unfold k (fun y => (up y).map fun above => (above, above)) z).getLast?).getD z

/-- `placesOf`, the nearest first. Of a place, only its index is read here. -/
def placesOf (k : Nat) (z : Zipper N A) : List Nat :=
  unfold k (fun crumbs : List (Crumb N A) =>
    match crumbs with
    | [] => none
    | c :: cs => some (c.before.length, cs)) z.crumbs

/-! ## `zipper-rebuild.ts` -/

/-- `Stop`: an entry of the whole tree, as a zipper, and its number in reading order. -/
structure Stop (N : Type u) (A : Type v) where
  zipper : Zipper N A
  order : Nat

/-- `NamedStop`: an entry below the top. -/
structure NamedStop (N : Type u) (A : Type v) extends Stop N A where
  name : N

structure Cursor where
  position : Nat
  start : Nat
deriving DecidableEq

def firstStop (k : Nat) (z : Zipper N A) : Stop N A := ⟨top k z, 0⟩

/-- `stopAt`, inside `stopsBelow` -/
def stopAt (above : Stop N A) (cursor : Cursor) : Option (NamedStop N A × Cursor) :=
  (above.zipper.focus.children[cursor.position]?).map fun entry =>
    (⟨⟨within above.zipper entry cursor.position, cursor.start⟩, entry.1⟩,
      ⟨cursor.position + 1, cursor.start + entry.2.size⟩)

def stopsBelow (k : Nat) (above : Stop N A) : List (NamedStop N A) :=
  if above.zipper.focus.children.length > 0 then unfold k (stopAt above) ⟨0, above.order + 1⟩
  else []

def nextLevel (k : Nat) (level : List (NamedStop N A)) :
    Option (List (NamedStop N A) × List (NamedStop N A)) :=
  if level.length > 0 then some (level, level.flatMap fun stop => stopsBelow k stop.toStop)
  else none

def levelsBelow (k : Nat) (first : Stop N A) : List (List (NamedStop N A)) :=
  unfold k (nextLevel k) (stopsBelow k first)

/-- `slice`: from `start` up to and without `stop`. Where the list ends sooner, it gives less. -/
def slice {T : Type x} (list : List T) (start stop : Nat) : List T :=
  (list.take stop).drop start

/-- `rebuildAt`, inside `rebuildLevel` -/
def rebuildAt (valueAt : Stop N A → C) (below : List (N × Tree N C))
    (level : List (NamedStop N A)) (cursor : Cursor) : Option ((N × Tree N C) × Cursor) :=
  (level[cursor.position]?).map fun stop =>
    let stopEnd := cursor.start + stop.zipper.focus.children.length
    let tree := Tree.node (valueAt stop.toStop) (slice below cursor.start stopEnd)
    ((stop.name, tree), ⟨cursor.position + 1, stopEnd⟩)

def rebuildLevel (k : Nat) (valueAt : Stop N A → C) (below : List (N × Tree N C))
    (level : List (NamedStop N A)) : List (N × Tree N C) :=
  unfold k (rebuildAt valueAt below level) ⟨0, 0⟩

/-- `enterAgain`: where there is no entry, it stays where it is. -/
def enterAgain (position : Nat) (above : Zipper N C) : Zipper N C :=
  (enter position above).getD above

/-- `rebuild`. The two `reduceRight` of the code are `foldr`. -/
def rebuild (k : Nat) (valueAt : Stop N A → C) (z : Zipper N A) : Zipper N C :=
  let first := firstStop k z
  let entries := (levelsBelow k first).foldr (fun level below => rebuildLevel k valueAt below level) []
  let rebuilt := Tree.node (valueAt first) entries
  (placesOf k z).foldr enterAgain ⟨rebuilt, []⟩

/-- `valuesOf` -/
def valuesOf (k : Nat) (z : Zipper N A) : List A :=
  let first := firstStop k z
  let stops := first :: (levelsBelow k first).flatten.map NamedStop.toStop
  (stops.mergeSort fun a b => a.order ≤ b.order).map fun stop => stop.zipper.extract

/-- `fill`. A read past the end of `values` gives `undefined` in the code, and `none` here. -/
def fill (k : Nat) (z : Zipper N A) (values : List C) : Zipper N (Option C) :=
  rebuild k (fun stop => values[stop.order]?) z

/-! ## `zipper-extend.ts` -/

def extend (k : Nat) (change : Zipper N A → C) (z : Zipper N A) : Zipper N C :=
  rebuild k (fun stop => change stop.zipper) z

def map (k : Nat) (change : A → C) (z : Zipper N A) : Zipper N C :=
  extend k (fun here => change here.extract) z

/-!
## The same `rebuild`, which gives `none` as soon as one lookup misses

`valueAt` may miss, `slice` misses if the list ends before `stop`, and
`enterAgain` misses if there is no entry. Nothing else differs.
-/

def sliceStrict {T : Type x} (list : List T) (start stop : Nat) : Option (List T) :=
  if stop ≤ list.length then some (slice list start stop) else none

def rebuildAtStrict (valueAt : Stop N A → Option C) (below : List (N × Tree N C))
    (level : List (NamedStop N A)) (cursor : Cursor) : Option (Option ((N × Tree N C) × Cursor)) :=
  match level[cursor.position]? with
  | none => some none
  | some stop =>
    let stopEnd := cursor.start + stop.zipper.focus.children.length
    (valueAt stop.toStop).bind fun value =>
      (sliceStrict below cursor.start stopEnd).map fun entries =>
        some ((stop.name, .node value entries), ⟨cursor.position + 1, stopEnd⟩)

def rebuildLevelStrict (k : Nat) (valueAt : Stop N A → Option C) (below : List (N × Tree N C))
    (level : List (NamedStop N A)) : Option (List (N × Tree N C)) :=
  unfoldM.{max u w, 0} k (rebuildAtStrict valueAt below level) ⟨0, 0⟩

def rebuildStrict (k : Nat) (valueAt : Stop N A → Option C) (z : Zipper N A) :
    Option (Zipper N C) :=
  let first := firstStop k z
  ((levelsBelow k first).foldrM (fun level below => rebuildLevelStrict k valueAt below level)
      []).bind fun entries =>
    (valueAt first).bind fun value =>
      (placesOf k z).foldrM enter ⟨.node value entries, []⟩

end Hodos.ListCode

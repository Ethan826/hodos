import Zipper.Traversal
import Zipper.Code

/-!
The data structure of the code, step by step: `tree.ts`, `tree-edits.ts`,
`zipper.ts`, `zipper-edits.ts`, and the part of `zipper-rebuild.ts` that calls
`refill`. `K` is the type of keys. A name record of the code (`kind`) is here the
functions `key` and `isSame`.
-/

namespace Hodos.Structure

universe u v w x y
variable {N : Type u} {A : Type v} {K : Type w} {B : Type x}

/-! ## The index of keys, a JavaScript object -/

/-- The own properties of the object, each key at most once. -/
abbrev Index (K : Type w) := List (K × Nat)

namespace Index
variable [DecidableEq K]

/-- Sets a property. One that is there already gets the new number. -/
def put (k : K) (i : Nat) : Index K → Index K
  | [] => [(k, i)]
  | (m, j) :: rest => if m = k then (m, i) :: rest else (m, j) :: put k i rest

/-- `Object.hasOwn`, and then the property. -/
def get (k : K) : Index K → Option Nat
  | [] => none
  | (m, j) :: rest => if m = k then some j else get k rest

/-- `Object.fromEntries`: one pair after another, so the later of two equal keys stays. -/
def fromEntries (pairs : List (K × Nat)) : Index K :=
  pairs.foldl (fun index pair => put pair.1 pair.2 index) []

end Index

/-! ## `tree.ts` -/

/-- A tree of the code: also the kept index, and the kept number of entries. -/
inductive CodeTree (K : Type w) (N : Type u) (A : Type v) where
  | node (value : A) (entries : List (N × CodeTree K N A)) (positions : Index K) (size : Nat)

namespace CodeTree

def value : CodeTree K N A → A
  | node a _ _ _ => a
def entries : CodeTree K N A → List (N × CodeTree K N A)
  | node _ es _ _ => es
def positions : CodeTree K N A → Index K
  | node _ _ index _ => index
/-- `sizeOf`: the number that is kept. -/
def size : CodeTree K N A → Nat
  | node _ _ _ n => n

end CodeTree

/-- `seal` of `tree.ts`: works out the size. -/
def sealTree (a : A) (es : List (N × CodeTree K N A)) (index : Index K) : CodeTree K N A :=
  .node a es index (es.foldl (fun sum entry => sum + entry.2.size) 1)

/-- `refill`: the index of the old tree is kept. -/
def refill (old : CodeTree K N A) (b : B) (es : List (N × CodeTree K N B)) : CodeTree K N B :=
  sealTree b es old.positions

/-- `setValue`: the entries, the index, and the size are kept. -/
def setValue (a : A) : CodeTree K N A → CodeTree K N A
  | .node _ es index n => .node a es index n

/-- `entryAt` -/
def entryAt (i : Nat) (t : CodeTree K N A) : Option (N × CodeTree K N A) := t.entries[i]?

section Keys
variable [DecidableEq K] (key : N → K)

/-- `positionsOf` -/
def positionsOf (es : List (N × CodeTree K N A)) : Index K :=
  Index.fromEntries (es.zipIdx.map fun p => (key p.1.1, p.2))

/-- `makeChecked` -/
def makeChecked (a : A) (es : List (N × CodeTree K N A)) : CodeTree K N A :=
  sealTree a es (positionsOf key es)

/-- `makeTree`. The code also says which name is in the way. -/
def makeTree (a : A) (es : List (N × CodeTree K N A)) : Option (CodeTree K N A) :=
  let index := positionsOf key es
  let comesAgain := fun p : (N × CodeTree K N A) × Nat => index.get (key p.1.1) != some p.2
  if es.zipIdx.any comesAgain then none else some (sealTree a es index)

/-- `positionOfKey` of `tree.ts`: it asks the kept index. -/
def indexOfKey (n : N) (t : CodeTree K N A) : Option Nat := t.positions.get (key n)

/-- `positionOf` -/
def indexOf (isSame : N → N → Bool) (n : N) (t : CodeTree K N A) : Option Nat :=
  (indexOfKey key n t).bind fun i =>
    (entryAt i t).bind fun entry => if isSame entry.1 n then some i else none

/-! ## `tree-edits.ts` -/

/-- `setEntry` -/
def setEntry (position : Nat) (entry : N × CodeTree K N A) (t : CodeTree K N A) :
    CodeTree K N A :=
  let changed := t.entries.zipIdx.map fun p => if p.2 = position then entry else p.1
  let hasNewKey := fun p : (N × CodeTree K N A) × Nat =>
    p.2 == position && key p.1.1 != key entry.1
  if t.entries.zipIdx.any hasNewKey then makeChecked key t.value changed
  else refill t t.value changed

/-- `addEntry` -/
def addEntry (entry : N × CodeTree K N A) (t : CodeTree K N A) : CodeTree K N A :=
  makeChecked key t.value (t.entries ++ [entry])

/-- `dropEntry` -/
def dropEntry (position : Nat) (t : CodeTree K N A) : CodeTree K N A :=
  makeChecked key t.value ((t.entries.zipIdx.filter fun p => p.2 != position).map Prod.fst)

end Keys

/-! ## `zipper.ts` -/

/-- A focus, and an optional place: `atTop` has none, and `under` has one. -/
inductive CodeZipper (K : Type w) (N : Type u) (A : Type v) where
  | atTop (focus : CodeTree K N A)
  | under (focus : CodeTree K N A) (above : CodeZipper K N A) (position : Nat) (name : N)

/-- `Place` -/
structure Place (K : Type w) (N : Type u) (A : Type v) where
  above : CodeZipper K N A
  position : Nat
  name : N

/--
The two tests `===` of `closeOver`. In JavaScript they compare objects, so they
can be false for equal values.
-/
structure Identity (K : Type w) (N : Type u) (A : Type v) where
  tree : CodeTree K N A → CodeTree K N A → Bool
  name : N → N → Bool

/-- All that is known of `===`: what is identical is equal. -/
def Identity.Sound (same : Identity K N A) : Prop :=
  (∀ s t, same.tree s t = true → s = t) ∧ ∀ m n, same.name m n = true → m = n

/-- The items of at most `steps` steps, one after another, until the first `none`. -/
def loop {Item : Type x} {State : Type y} (step : State → Option (Item × State)) :
    Nat → State → List Item
  | 0, _ => []
  | steps + 1, state =>
    match step state with
    | none => []
    | some (item, next) => item :: loop step steps next

namespace CodeZipper

def focusOf : CodeZipper K N A → CodeTree K N A
  | atTop t => t
  | under t _ _ _ => t

def placeOf : CodeZipper K N A → Option (Place K N A)
  | atTop _ => none
  | under _ above position name => some ⟨above, position, name⟩

/-- `seal` of `zipper.ts` -/
def sealZipper (focus : CodeTree K N A) : Option (Place K N A) → CodeZipper K N A
  | none => atTop focus
  | some place => under focus place.above place.position place.name

def replace (focus : CodeTree K N A) (z : CodeZipper K N A) : CodeZipper K N A :=
  sealZipper focus z.placeOf

def moveTo (place : Place K N A) (z : CodeZipper K N A) : CodeZipper K N A :=
  sealZipper z.focusOf (some place)

def within (above : CodeZipper K N A) (entry : N × CodeTree K N A) (position : Nat) :
    CodeZipper K N A :=
  sealZipper entry.2 (some ⟨above, position, entry.1⟩)

def enter (position : Nat) (above : CodeZipper K N A) : Option (CodeZipper K N A) :=
  (entryAt position above.focusOf).map fun entry => within above entry position

def children (above : CodeZipper K N A) : List (CodeZipper K N A) :=
  above.focusOf.entries.zipIdx.map fun p => within above p.1 p.2

/-- `placesOf`, with at most `steps` steps. The code has `2 ^ 32`. -/
def placesOf (steps : Nat) (z : CodeZipper K N A) : List (Place K N A) :=
  loop (fun z : CodeZipper K N A => z.placeOf.map fun place => (place, place.above)) steps z

def segments (steps : Nat) (z : CodeZipper K N A) : List N :=
  ((placesOf steps z).map Place.name).reverse

section Keys
variable [DecidableEq K] (key : N → K)

def down (isSame : N → N → Bool) (n : N) (z : CodeZipper K N A) : Option (CodeZipper K N A) :=
  (indexOf key isSame n z.focusOf).bind fun position => enter position z

def follow (isSame : N → N → Bool) (names : List N) (z : CodeZipper K N A) :
    Option (CodeZipper K N A) :=
  names.foldl (fun reached n => reached.bind (down key isSame n)) (some z)

/-- `close` in `closeOver`: a new folder. -/
def close (t : CodeTree K N A) (place : Place K N A) : CodeZipper K N A :=
  replace (setEntry key place.position (place.name, t) place.above.focusOf) place.above

/-- `isUnchanged` in `closeOver` -/
def isUnchanged (same : Identity K N A) (t : CodeTree K N A) (place : Place K N A)
    (entry : N × CodeTree K N A) : Bool :=
  same.tree entry.2 t && same.name entry.1 place.name

def closeOver (same : Identity K N A) (t : CodeTree K N A) (place : Place K N A) :
    CodeZipper K N A :=
  match entryAt place.position place.above.focusOf with
  | none => close key t place
  | some entry => if isUnchanged same t place entry then place.above else close key t place

def up (same : Identity K N A) (z : CodeZipper K N A) : Option (CodeZipper K N A) :=
  z.placeOf.map (closeOver key same z.focusOf)

/--
`top`, with at most `steps` steps. Two values that are equal can be identical in
one step and not in another, so step `i` has its own test `same i`.
-/
def top (same : Nat → Identity K N A) (steps : Nat) (z : CodeZipper K N A) :
    CodeZipper K N A :=
  let step := fun state : Nat × CodeZipper K N A =>
    (up key (same state.1) state.2).map fun y => (y, (state.1 + 1, y))
  ((loop step steps (0, z)).getLast?).getD z

def root (same : Nat → Identity K N A) (steps : Nat) (z : CodeZipper K N A) : CodeTree K N A :=
  (top key same steps z).focusOf

/-! ## `zipper-edits.ts` -/

/-- `faultOf`: the name of the entry that is in the way. The code makes a failure of it. -/
def faultOf (n : N) (counts : Nat → Bool) (t : CodeTree K N A) : Option N :=
  (indexOfKey key n t).bind fun position =>
    if counts position then (entryAt position t).map Prod.fst else none

/-- `refuseFault`. Which failure it is does not matter here. -/
def refuseFault {T : Type x} (make : Unit → T) : Option N → Option T
  | some _ => none
  | none => some (make ())

def edit (f : A → A) (z : CodeZipper K N A) : CodeZipper K N A :=
  replace (setValue (f z.focusOf.value) z.focusOf) z

def insert (n : N) (t : CodeTree K N A) (z : CodeZipper K N A) : Option (CodeZipper K N A) :=
  refuseFault (fun _ => replace (addEntry key (n, t) z.focusOf) z)
    (faultOf key n (fun _ => true) z.focusOf)

def remove (z : CodeZipper K N A) : Option (CodeZipper K N A) :=
  z.placeOf.map fun place =>
    replace (dropEntry key place.position place.above.focusOf) place.above

/-- `renamed`: it asks the folder above as it was on the way down. -/
def renamed (n : N) (place : Place K N A) : Option (Place K N A) :=
  refuseFault (fun _ => { place with name := n })
    (faultOf key n (fun position => position != place.position) place.above.focusOf)

def rename (n : N) (z : CodeZipper K N A) : Option (CodeZipper K N A) :=
  (z.placeOf.bind (renamed key n)).map fun place => moveTo place z

end Keys
end CodeZipper

/-! ## `zipper-rebuild.ts`, up to the new tree -/

section Rebuild
open CodeZipper

/-- `NamedStop` -/
structure CodeStop (K : Type w) (N : Type u) (A : Type v) where
  name : N
  order : Nat
  zipper : CodeZipper K N A

/-- `stopsBelow`. The cursor is `(position, start)`. -/
def stopsBelow (steps : Nat) (z : CodeZipper K N A) (order : Nat) : List (CodeStop K N A) :=
  let stopAt := fun cursor : Nat × Nat => (entryAt cursor.1 z.focusOf).map fun entry =>
    (CodeStop.mk entry.1 cursor.2 (within z entry cursor.1),
      (cursor.1 + 1, cursor.2 + entry.2.size))
  if z.focusOf.entries.isEmpty then [] else loop stopAt steps (0, order + 1)

/-- `nextLevel` -/
def nextLevel (steps : Nat) (level : List (CodeStop K N A)) :
    Option (List (CodeStop K N A) × List (CodeStop K N A)) :=
  if level.isEmpty then none
  else some (level, level.flatMap fun stop => stopsBelow steps stop.zipper stop.order)

/-- `levelsBelow` -/
def levelsBelow (steps : Nat) (z : CodeZipper K N A) (order : Nat) :
    List (List (CodeStop K N A)) :=
  loop (nextLevel steps) steps (stopsBelow steps z order)

/--
`rebuildLevel`. `fill` is `refill` in the code. It is a parameter here, with any
type `R` of results, so that a statement can speak of each call.
-/
def rebuildLevel {R : Type y} (steps : Nat) (fill : CodeTree K N A → B → List (N × R) → R)
    (valueAt : CodeZipper K N A → Nat → B) (below : List (N × R))
    (level : List (CodeStop K N A)) : List (N × R) :=
  let rebuildAt := fun cursor : Nat × Nat => (level[cursor.1]?).map fun stop =>
    let old := stop.zipper.focusOf
    let stopAt := cursor.2 + old.entries.length
    let slice := (below.drop cursor.2).take (stopAt - cursor.2)
    ((stop.name, fill old (valueAt stop.zipper stop.order) slice), (cursor.1 + 1, stopAt))
  loop rebuildAt steps (0, 0)

/-- `rebuilt` in `rebuild`, for a zipper `z` that is at the top. -/
def rebuildWith {R : Type y} (steps : Nat) (fill : CodeTree K N A → B → List (N × R) → R)
    (valueAt : CodeZipper K N A → Nat → B) (z : CodeZipper K N A) : R :=
  let entries := (levelsBelow steps z 0).foldr
    (fun level below => rebuildLevel steps fill valueAt below level) []
  fill z.focusOf (valueAt z 0) entries

end Rebuild

/-! ## What a value of the code means in the model -/

mutual
def CodeTree.meaning : CodeTree K N A → Tree N A
  | .node a es _ _ => .node a (meaningKids es)
def meaningKids : List (N × CodeTree K N A) → List (N × Tree N A)
  | [] => []
  | (n, t) :: es => (n, t.meaning) :: meaningKids es
end

namespace CodeZipper

/-- The focus goes back at `position` under `name`, in the place of the entry that is there. -/
def crumbs : CodeZipper K N A → List (Crumb N A)
  | atTop _ => []
  | under _ above position name =>
    { name := name
      value := above.focusOf.value
      before := meaningKids (above.focusOf.entries.take position)
      after := meaningKids (above.focusOf.entries.drop (position + 1)) } :: above.crumbs

def meaning (z : CodeZipper K N A) : Zipper N A := ⟨z.focusOf.meaning, z.crumbs⟩

/-- The number of folders above the focus. -/
def depth : CodeZipper K N A → Nat
  | atTop _ => 0
  | under _ above _ _ => above.depth + 1

end CodeZipper

/-! ## The property that every value of the code has -/

/-- The index gives the position of each key of the list, and nothing for other keys. -/
def Indexes [DecidableEq K] (index : Index K) (ks : List K) : Prop :=
  ∀ k i, index.get k = some i ↔ ks[i]? = some k

/-- The index of the top of `t` is right. -/
def IndexRight [DecidableEq K] (key : N → K) (t : CodeTree K N A) : Prop :=
  Indexes t.positions (keys key t.entries)

mutual
/-- At every level the index is right, and so is the size. So the keys are apart. -/
def CodeTree.Good [DecidableEq K] (key : N → K) : CodeTree K N A → Prop
  | .node _ es index n =>
    Indexes index (keys key es) ∧ n = 1 + (es.map fun p => p.2.size).sum ∧ GoodKids key es
def GoodKids [DecidableEq K] (key : N → K) : List (N × CodeTree K N A) → Prop
  | [] => True
  | (_, t) :: es => t.Good key ∧ GoodKids key es
end

/--
The property of every zipper. The folder above has it too. The position is that of
an entry there, and no entry at another position has the key of the name. Nothing
is said of the entry at the position: it can differ from the focus in all ways.
-/
def CodeZipper.Good [DecidableEq K] (key : N → K) : CodeZipper K N A → Prop
  | .atTop t => t.Good key
  | .under t above position name =>
    above.Good key ∧ t.Good key ∧ position < above.focusOf.entries.length ∧
      ∀ i, (keys key above.focusOf.entries)[i]? = some (key name) → i = position

/-! Decidability, for the trials and the examples. -/

mutual
def CodeTree.decEq [DecidableEq K] [DecidableEq N] [DecidableEq A] :
    (s t : CodeTree K N A) → Decidable (s = t)
  | .node a es i n, .node b fs j m =>
    match decEq a b, entriesDecEq es fs, decEq i j, decEq n m with
    | isTrue h, isTrue h', isTrue h'', isTrue h''' => isTrue (by rw [h, h', h'', h'''])
    | isFalse h, _, _, _ => isFalse (by intro e; cases e; exact h rfl)
    | _, isFalse h, _, _ => isFalse (by intro e; cases e; exact h rfl)
    | _, _, isFalse h, _ => isFalse (by intro e; cases e; exact h rfl)
    | _, _, _, isFalse h => isFalse (by intro e; cases e; exact h rfl)
def entriesDecEq [DecidableEq K] [DecidableEq N] [DecidableEq A] :
    (es fs : List (N × CodeTree K N A)) → Decidable (es = fs)
  | [], [] => isTrue rfl
  | [], _ :: _ => isFalse (by intro e; cases e)
  | _ :: _, [] => isFalse (by intro e; cases e)
  | (n, s) :: es, (m, t) :: fs =>
    match decEq n m, CodeTree.decEq s t, entriesDecEq es fs with
    | isTrue h, isTrue h', isTrue h'' => isTrue (by rw [h, h', h''])
    | isFalse h, _, _ => isFalse (by intro e; cases e; exact h rfl)
    | _, isFalse h, _ => isFalse (by intro e; cases e; exact h rfl)
    | _, _, isFalse h => isFalse (by intro e; cases e; exact h rfl)
end

instance [DecidableEq K] [DecidableEq N] [DecidableEq A] : DecidableEq (CodeTree K N A) :=
  CodeTree.decEq
deriving instance DecidableEq for CodeZipper

end Hodos.Structure

import Zipper.Traversal

/-!
The algorithms of `traverse-list.ts`, `zipper-rebuild.ts`, `zipper-traverse.ts`,
`tree.ts`, and `zipper-edits.ts`, as far as S20 and S21 speak of them.
-/

namespace Hodos

universe u v w
variable {N : Type u} {A : Type v} {B : Type u}

/-! ## `traverse-list.ts` -/

/-- The usual definition: the first item, and then the others. -/
def traverseList {F : Type u → Type w} [Applicative F] (f : A → F B) : List A → F (List B)
  | [] => pure []
  | a :: as => (fun b bs => b :: bs) <$> f a <*> traverseList f as

/-- Adds one item after another at the end of a list. -/
def traverseByAdding {F : Type u → Type w} [Applicative F] (f : A → F B) (items : List A) :
    F (List B) :=
  items.foldl (fun done a => (fun bs b => bs ++ [b]) <$> done <*> f a) (pure [])

/-- `joinNeighbors`: the lists with an even index, each joined with the next one if any. -/
def joinNeighbors {L : Type w} (join : L → L → L) (lists : List L) : List L :=
  ((lists.zipIdx.filter fun p => p.2 % 2 == 0).map Prod.fst).mapIdx fun half left =>
    match lists[half * 2 + 1]? with
    | some next => join left next
    | none => left

/-- `k` rounds of `joinNeighbors`. The code has `doublings = 32`. -/
def rounds {L : Type w} (join : L → L → L) : Nat → List L → List L
  | 0, lists => lists
  | k + 1, lists => rounds join k (joinNeighbors join lists)

/-- `traverseList` of the code, with `k` for `doublings`. -/
def traversePairs {F : Type u → Type w} [Applicative F] (k : Nat) (f : A → F B)
    (items : List A) : F (List B) :=
  let start := fun a => (fun b => [b]) <$> f a
  let join := fun left right => (fun bs cs => bs ++ cs) <$> left <*> right
  match rounds join k (items.map start) with
  | [] => pure []
  | first :: _ => first

/-! ## `zipper-rebuild.ts` -/

mutual
/-- `sizeOf`: the number of entries, the top included. -/
def Tree.size : Tree N A → Nat
  | .node _ ks => 1 + sizeKids ks
def sizeKids : List (N × Tree N A) → Nat
  | [] => 0
  | (_, t) :: ks => t.size + sizeKids ks
end

/-- `NamedStop`. The code holds a zipper, of which these functions read only the focus. -/
structure Stop (N : Type u) (A : Type v) where
  name : N
  order : Nat
  tree : Tree N A

/-- `stopsBelow`: the first has the number `start`, each other one that after all below it. -/
def stopsFrom (start : Nat) : List (N × Tree N A) → List (Stop N A)
  | [] => []
  | (n, t) :: ks => ⟨n, start, t⟩ :: stopsFrom (start + t.size) ks

def Stop.below (s : Stop N A) : List (Stop N A) := stopsFrom (s.order + 1) s.tree.children

/-- `levelsBelow`: a level, and then the entries below it, for at most `steps` levels. -/
def levels : (steps : Nat) → List (Stop N A) → List (List (Stop N A))
  | 0, _ => []
  | _ + 1, [] => []
  | steps + 1, s :: ss => (s :: ss) :: levels steps ((s :: ss).flatMap Stop.below)

/-- `valuesOf`: level by level, and then sorted by the number. -/
def valuesOf (steps : Nat) (t : Tree N A) : List A :=
  let stops := (levels steps (stopsFrom 1 t.children)).flatten
  let numbered := (0, t.value) :: stops.map fun s => (s.order, s.tree.value)
  (numbered.mergeSort fun a b => a.1 ≤ b.1).map Prod.snd

/-- `rebuildLevel`: `below` has the new entries of the next level, and `start` counts those taken. -/
def rebuildLevel {C : Type w} (valueAt : Nat → C) (below : List (N × Tree N C)) (start : Nat) :
    List (Stop N A) → List (N × Tree N C)
  | [] => []
  | s :: ss =>
    let count := s.tree.children.length
    (s.name, .node (valueAt s.order) ((below.drop start).take count))
      :: rebuildLevel valueAt below (start + count) ss

/-- `rebuild` of the whole tree, from the lowest level up. -/
def rebuildTree {C : Type w} (steps : Nat) (valueAt : Nat → C) (t : Tree N A) : Tree N C :=
  .node (valueAt 0) ((levels steps (stopsFrom 1 t.children)).foldr
    (fun level below => rebuildLevel valueAt below 0 level) [])

/--
`fill`. The code reads `values[order]`, which is `undefined` past the end of the
list. Here that is `none`, so a filled tree holds `some` where a value was there.
-/
def Tree.fill (steps : Nat) (t : Tree N A) (values : List B) : Tree N (Option B) :=
  rebuildTree steps (fun order => values[order]?) t

namespace Zipper

/-- The indexes from the root to the focus, as in `placesOf`. -/
def indexes (z : Zipper N A) : List Nat := (z.crumbs.map fun c => c.before.length).reverse

/-- `enterAgain`: where there is no entry, it stays. -/
def enterAgain (z : Zipper N A) (i : Nat) : Zipper N A := (downAt i z).getD z

def fill (steps : Nat) (z : Zipper N A) (values : List B) : Zipper N (Option B) :=
  z.indexes.foldl enterAgain ⟨z.root.fill steps values, []⟩

/-- `traverse` of `zipper-traverse.ts`. A run of `unfold` has at most `2 ^ k` steps. -/
def traverseCode {F : Type u → Type w} [Applicative F] (k : Nat) (f : A → F B)
    (z : Zipper N A) : F (Zipper N (Option B)) :=
  z.fill (2 ^ k) <$> traversePairs k f (valuesOf (2 ^ k) z.root)

end Zipper

/-- `traverseTree`: through the zipper at the top. -/
def Tree.traverseCode {F : Type u → Type w} [Applicative F] (k : Nat) (f : A → F B)
    (t : Tree N A) : F (Tree N (Option B)) :=
  (fun z : Zipper N (Option B) => z.focus) <$> (Zipper.mk t []).traverseCode k f

/-! ## Names with a key -/

section Keys
variable {K : Type w} [DecidableEq K]

/-- The keys of a list of children. -/
def keys {T : Type v} (key : N → K) (ks : List (N × T)) : List K := (names ks).map key

mutual
/-- No two children of one node have the same key, at every level. -/
def Tree.KeyWF (key : N → K) : Tree N A → Prop
  | .node _ ks => (keys key ks).Nodup ∧ KeyWFKids key ks
def KeyWFKids (key : N → K) : List (N × Tree N A) → Prop
  | [] => True
  | (_, t) :: ks => t.KeyWF key ∧ KeyWFKids key ks
end

/-- `positionOfKey`. If a key comes twice, the later index stays. -/
def positionOfKey {T : Type v} (key : N → K) (k : K) : List (N × T) → Option Nat
  | [] => none
  | (m, _) :: ks =>
    match positionOfKey key k ks with
    | some i => some (i + 1)
    | none => if key m = k then some 0 else none

namespace Zipper

def KeyWF (key : N → K) (z : Zipper N A) : Prop := z.root.KeyWF key

/-- `down` of the code: the entry with the key, if `isSame` accepts its name. -/
def downByKey (key : N → K) (isSame : N → N → Bool) (n : N) (z : Zipper N A) :
    Option (Zipper N A) :=
  (positionOfKey key (key n) z.focus.children).bind fun i =>
    (z.focus.children[i]?).bind fun entry =>
      if isSame entry.1 n then downAt i z else none

/-- `insert` of the code: it refuses a key that is taken. -/
def insertByKey (key : N → K) (n : N) (t : Tree N A) (z : Zipper N A) : Option (Zipper N A) :=
  if (positionOfKey key (key n) z.focus.children).isSome then none
  else some ⟨.node z.focus.value (z.focus.children ++ [(n, t)]), z.crumbs⟩

/--
`rename` of the code. It asks the folder above as it was on the way down, in
which the focus still has its name `old` of that time. A key at another index
than that of the focus is taken.
-/
def renameByKey (key : N → K) (old n : N) (z : Zipper N A) : Option (Zipper N A) :=
  match z.crumbs with
  | [] => none
  | c :: cs =>
    match positionOfKey key (key n) (c.before ++ (old, z.focus) :: c.after) with
    | some i => if i = c.before.length then some ⟨z.focus, { c with name := n } :: cs⟩ else none
    | none => some ⟨z.focus, { c with name := n } :: cs⟩

end Zipper

/--
What `isSame` must satisfy. The code asks it only of two names with one key. There
it has to say whether they are equal, where equal is what the model means by it.
-/
def Decides (key : N → K) (isSame : N → N → Bool) : Prop :=
  ∀ m n, key m = key n → (isSame m n = true ↔ m = n)

end Keys

end Hodos

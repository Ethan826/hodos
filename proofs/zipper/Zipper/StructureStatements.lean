import Zipper.Structure
import Zipper.CodeStatements

/-!
The statements S27 and S28 of `statements-new.md`, before any proof. The brief asks
for more than their text: a name that has a word after the number is such a part.
-/

namespace Hodos.Structure
open CodeZipper

universe u v w x y

/-! ## S27: a zipper of the code -/

/--
The code gives `result`, where the model gives `expected`: it succeeds exactly when
the model does, it means the same, and the result has the property again.
-/
def Agrees {N : Type u} {A : Type v} {K : Type w} [DecidableEq K] (key : N → K)
    (result : Option (CodeZipper K N A)) (expected : Option (Zipper N A)) : Prop :=
  (∀ y, result = some y → y.Good key) ∧ result.map meaning = expected

/-- `insert` of the model, for which a taken key counts as a taken name. -/
def insertFree {N : Type u} {A : Type v} {K : Type w} [DecidableEq N] [DecidableEq K]
    (key : N → K) (n : N) (t : Tree N A) (z : Zipper N A) : Option (Zipper N A) :=
  if key n ∈ keys key z.focus.children then none else Zipper.insert n t z

/-- `rename` of the model, for which a taken key counts as a taken name. -/
def renameFree {N : Type u} {A : Type v} {K : Type w} [DecidableEq N] [DecidableEq K]
    (key : N → K) (n : N) (z : Zipper N A) : Option (Zipper N A) :=
  match z.crumbs with
  | [] => none
  | c :: _ => if key n ∈ keys key (c.before ++ c.after) then none else Zipper.rename n z

/-- Each step of `top` has a test of its own, and each `steps` is enough that covers the depth. -/
def S27 : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq N] [DecidableEq K]
    (key : N → K) (isSame : N → N → Bool), Decides key isSame →
  (∀ t : CodeTree K N A, t.Good key → Agrees key (some (atTop t)) (some ⟨t.meaning, []⟩)) ∧
  ∀ z : CodeZipper K N A, z.Good key →
    (∀ n, Agrees key (down key isSame n z) (Zipper.down n z.meaning)) ∧
    (∀ i, Agrees key (enter i z) (Zipper.downAt i z.meaning)) ∧
    (∀ i, Agrees key z.children[i]? (Zipper.downAt i z.meaning)) ∧
    (∀ same : Identity K N A, same.Sound →
      Agrees key (up key same z) (Zipper.up z.meaning)) ∧
    (∀ ns, Agrees key (follow key isSame ns z) (Zipper.follow ns z.meaning)) ∧
    (∀ f, Agrees key (some (edit f z)) (some (Zipper.edit f z.meaning))) ∧
    (∀ t : CodeTree K N A, t.Good key →
      Agrees key (some (replace t z)) (some (Zipper.replace t.meaning z.meaning))) ∧
    (∀ n (t : CodeTree K N A), t.Good key →
      Agrees key (insert key n t z) (insertFree key n t.meaning z.meaning)) ∧
    Agrees key (remove key z) (Zipper.remove z.meaning) ∧
    (∀ n, Agrees key (rename key n z) (renameFree key n z.meaning)) ∧
    ∀ (same : Nat → Identity K N A) (steps : Nat), (∀ i, (same i).Sound) → z.depth ≤ steps →
      Agrees key (some (top key same steps z)) (some z.meaning.top) ∧
      (root key same steps z).Good key ∧
      (root key same steps z).meaning = z.meaning.root ∧
      segments steps z = z.meaning.path

/-- After `insertFree` and `renameFree` let a key pass, the model does not refuse the name. -/
def S27_free : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq N] [DecidableEq K]
    (key : N → K) (n : N) (t : Tree N A) (z : Zipper N A),
  (insertFree key n t z = none ↔ key n ∈ keys key z.focus.children) ∧
  (renameFree key n z = none ↔
    z.crumbs = [] ∨ ∃ c ∈ z.crumbs.head?, key n ∈ keys key (c.before ++ c.after))

/--
Both branches of `closeOver`. If the entry is unchanged, `up` gives the very folder
from which the way came, and else a new one. The new one would always be right.
-/
def S27_branches : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq K]
    (key : N → K) (same : Identity K N A) (t : CodeTree K N A) (above : CodeZipper K N A)
    (position : Nat) (name : N), same.Sound → (under t above position name).Good key →
  let place : Place K N A := ⟨above, position, name⟩
  ∃ entry, entryAt position above.focusOf = some entry ∧
    (isUnchanged same t place entry = true →
      closeOver key same t place = above ∧
      some above.meaning = Zipper.up (under t above position name).meaning) ∧
    (isUnchanged same t place entry = false → closeOver key same t place = close key t place) ∧
    (close key t place).Good key ∧
    some (close key t place).meaning = Zipper.up (under t above position name).meaning

/-- What the operations of S27 can make from the trees that have the property. -/
inductive Made {N : Type u} {A : Type v} {K : Type w} [DecidableEq K] (key : N → K)
    (isSame : N → N → Bool) : CodeZipper K N A → Prop
  | atTop {t} : t.Good key → Made key isSame (atTop t)
  | down {z y n} : Made key isSame z → down key isSame n z = some y → Made key isSame y
  | enter {z y i} : Made key isSame z → enter i z = some y → Made key isSame y
  | children {z y} : Made key isSame z → y ∈ z.children → Made key isSame y
  | up {z y} {same : Identity K N A} : Made key isSame z → same.Sound →
      up key same z = some y → Made key isSame y
  | follow {z y ns} : Made key isSame z → follow key isSame ns z = some y → Made key isSame y
  | edit {z f} : Made key isSame z → Made key isSame (edit f z)
  | replace {z t} : Made key isSame z → t.Good key → Made key isSame (replace t z)
  | insert {z y n t} : Made key isSame z → t.Good key → insert key n t z = some y →
      Made key isSame y
  | remove {z y} : Made key isSame z → remove key z = some y → Made key isSame y
  | rename {z y n} : Made key isSame z → rename key n z = some y → Made key isSame y

/-- The property is the exact one: each zipper that has it can be made. -/
def S27_exact : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq K]
    (key : N → K) (isSame : N → N → Bool) (z : CodeZipper K N A),
  Made key isSame z ↔ z.Good key

/-- The meaning has its keys apart at every level, which S21 asks for. -/
def S27_keyWF : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq K]
    (key : N → K) (z : CodeZipper K N A), z.Good key → z.meaning.KeyWF key

/--
The trees to start from. `makeTree` succeeds exactly when the keys are apart, and
gives a tree that has the property. Such trees mean exactly those with keys apart.
-/
def S27_start : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq K] (key : N → K),
  (∀ (a : A) (es : List (N × CodeTree K N A)), (∀ e ∈ es, e.2.Good key) →
    ((makeTree key a es).isSome ↔ (keys key es).Nodup) ∧
    ∀ t, makeTree key a es = some t → t.Good key ∧ t.meaning = .node a (meaningKids es)) ∧
  ∀ t : Tree N A, t.KeyWF key ↔ ∃ c : CodeTree K N A, c.Good key ∧ c.meaning = t

/-- The kept size is the number of entries. -/
def S27_size : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq K]
    (key : N → K) (t : CodeTree K N A), t.Good key → t.size = t.meaning.size

/-! ## S28: the kept index -/

def S28 : Prop := ∀ (N : Type u) (A : Type v) (B : Type x) (K : Type w) [DecidableEq K]
    (key : N → K),
  (∀ (a : A) (es : List (N × CodeTree K N A)), (keys key es).Nodup →
    IndexRight key (makeChecked key a es)) ∧
  ∀ t : CodeTree K N A, IndexRight key t →
    (∀ (b : B) (es : List (N × CodeTree K N B)), keys key es = keys key t.entries →
      IndexRight key (refill t b es)) ∧
    (∀ position entry, (keys key (setEntry key position entry t).entries).Nodup →
      IndexRight key (setEntry key position entry t)) ∧
    (∀ entry, (keys key (t.entries ++ [entry])).Nodup → IndexRight key (addEntry key entry t)) ∧
    ∀ position, IndexRight key (dropEntry key position t)

/-- A right index implies that the keys are apart, so no weaker condition would do. -/
def S28_exact : Prop := ∀ (N : Type u) (A : Type v) (B : Type x) (K : Type w) [DecidableEq K]
    (key : N → K),
  (∀ (a : A) (es : List (N × CodeTree K N A)),
    IndexRight key (makeChecked key a es) ↔ (keys key es).Nodup) ∧
  ∀ t : CodeTree K N A, IndexRight key t →
    (keys key t.entries).Nodup ∧
    ∀ (b : B) (es : List (N × CodeTree K N B)),
      IndexRight key (refill t b es) ↔ keys key es = keys key t.entries

/-- What a caller of `refill` grants: the names of the old entries, in their order. -/
def Granted {N : Type u} {A : Type v} {K : Type w} {R : Type y} (old : CodeTree K N A)
    (es : List (N × R)) : Prop := names es = names old.entries

/--
The callers. `setEntry` calls `refill` only if no key is new, and then the keys are
those of before. `rebuild` calls it at each entry with the very names. Here `fill` is
the function that says, instead of a tree, whether this call and all below it are
granted. The last part is what follows for the tree that `rebuild` makes.
-/
def S28_callers : Prop := ∀ (N : Type u) (A : Type v) (B : Type x) (K : Type w) [DecidableEq K]
    (key : N → K),
  (∀ (t : CodeTree K N A) (position : Nat) (entry : N × CodeTree K N A),
    let changed := t.entries.zipIdx.map fun p => if p.2 = position then entry else p.1
    (t.entries.zipIdx.any fun p => p.2 == position && key p.1.1 != key entry.1) = false →
      setEntry key position entry t = refill t t.value changed ∧
      keys key changed = keys key t.entries) ∧
  ∀ (z : CodeZipper K N A) (steps : Nat) (valueAt : CodeZipper K N A → Nat → B),
    z.focusOf.meaning.size ≤ steps →
      rebuildWith steps (fun old _ es => Granted old es ∧ ∀ e ∈ es, e.2) valueAt z ∧
      (z.focusOf.Good key → (rebuildWith steps refill valueAt z).Good key)

end Hodos.Structure

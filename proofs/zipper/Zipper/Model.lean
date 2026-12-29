/-!
The model of `statements.md`. `N` is the type of names, `A` the type of values.
Everything here is computable.
-/

namespace Hodos

universe u v w

/-- A value, and the named children in order. -/
inductive Tree (N : Type u) (A : Type v) where
  | node (value : A) (children : List (N × Tree N A))

namespace Tree
variable {N : Type u} {A : Type v}

def value : Tree N A → A
  | node a _ => a

def children : Tree N A → List (N × Tree N A)
  | node _ ks => ks

end Tree

/-- The names in a list of children. -/
def names {N : Type u} {T : Type v} (ks : List (N × T)) : List N := ks.map Prod.fst

mutual
/-- No two children of one node have the same name, at every level. -/
def Tree.WF {N : Type u} {A : Type v} : Tree N A → Prop
  | .node _ ks => (names ks).Nodup ∧ WFKids ks
/-- Each tree in the list is well formed. -/
def WFKids {N : Type u} {A : Type v} : List (N × Tree N A) → Prop
  | [] => True
  | (_, t) :: ks => t.WF ∧ WFKids ks
end

/-- One step above the focus. `before` and `after` are in the order of the tree. -/
structure Crumb (N : Type u) (A : Type v) where
  name : N
  value : A
  before : List (N × Tree N A)
  after : List (N × Tree N A)

/-- The focus, and the crumbs with the nearest first. -/
structure Zipper (N : Type u) (A : Type v) where
  focus : Tree N A
  crumbs : List (Crumb N A)

variable {N : Type u} {A : Type v} {B : Type w}

/-- The parent that a crumb describes, with `t` in the hole. -/
def plug (c : Crumb N A) (t : Tree N A) : Tree N A :=
  .node c.value (c.before ++ (c.name, t) :: c.after)

/-- Splits a list at the first child called `n`: before it, its tree, after it. -/
def findChild {T : Type v} [DecidableEq N] (n : N) :
    List (N × T) → Option (List (N × T) × T × List (N × T))
  | [] => none
  | (m, t) :: ks =>
    if m = n then some ([], t, ks)
    else (findChild n ks).map fun r => ((m, t) :: r.1, r.2.1, r.2.2)

def rebuild (t : Tree N A) : List (Crumb N A) → Tree N A
  | [] => t
  | c :: cs => rebuild (plug c t) cs

namespace Zipper

def down [DecidableEq N] (n : N) (z : Zipper N A) : Option (Zipper N A) :=
  (findChild n z.focus.children).map fun r =>
    ⟨r.2.1, ⟨n, z.focus.value, r.1, r.2.2⟩ :: z.crumbs⟩

def up (z : Zipper N A) : Option (Zipper N A) :=
  match z.crumbs with
  | [] => none
  | c :: cs => some ⟨plug c z.focus, cs⟩

/-- The whole tree. -/
def root (z : Zipper N A) : Tree N A := rebuild z.focus z.crumbs

/-- The names from the root to the focus. -/
def path (z : Zipper N A) : List N := (z.crumbs.map Crumb.name).reverse

def WF (z : Zipper N A) : Prop := z.root.WF

/-- The same tree, with the focus at its root. -/
def top (z : Zipper N A) : Zipper N A := ⟨z.root, []⟩

/-- The Kleisli composition of the `down`s. -/
def follow [DecidableEq N] : List N → Zipper N A → Option (Zipper N A)
  | [], z => some z
  | n :: ns, z => (down n z).bind (follow ns)

/-- `z` focused at the path `q`, counted from the root. -/
def focusAt [DecidableEq N] (q : List N) (z : Zipper N A) : Option (Zipper N A) :=
  follow q z.top

/-- `k` times `up`. -/
def ups : Nat → Zipper N A → Option (Zipper N A)
  | 0, z => some z
  | k + 1, z => (up z).bind (ups k)

end Zipper

/-- `ups` times `up`, then `names`. -/
structure Nav (N : Type u) where
  ups : Nat
  names : List N
deriving DecidableEq

namespace Nav

def one : Nav N := ⟨0, []⟩

def mul (a b : Nav N) : Nav N :=
  if b.ups ≤ a.names.length then
    ⟨a.ups, a.names.take (a.names.length - b.ups) ++ b.names⟩
  else
    ⟨a.ups + (b.ups - a.names.length), b.names⟩

/-- After the ups, the first name is not the one that the last `up` left. -/
def Canonical (a : Nav N) (z : Zipper N A) : Prop :=
  ∀ k n, a.ups = k + 1 → a.names.head? = some n → (z.crumbs[k]?).map Crumb.name ≠ some n

end Nav

mutual
def Tree.map (f : A → B) : Tree N A → Tree N B
  | .node a ks => .node (f a) (mapKids f ks)
def mapKids (f : A → B) : List (N × Tree N A) → List (N × Tree N B)
  | [] => []
  | (n, t) :: ks => (n, t.map f) :: mapKids f ks
end

mutual
/-- `t` stands under the crumbs `cs`. Each entry gets `f` of the zipper at it. -/
def extendTree (f : Zipper N A → B) (cs : List (Crumb N A)) : Tree N A → Tree N B
  | .node a ks => .node (f ⟨.node a ks, cs⟩) (extendKids f cs a [] ks [])
/-- `ks` stand between `pre` and `post`, under a parent with the value `a`. -/
def extendKids (f : Zipper N A → B) (cs : List (Crumb N A)) (a : A)
    (pre : List (N × Tree N A)) :
    List (N × Tree N A) → List (N × Tree N A) → List (N × Tree N B)
  | [], _ => []
  | (n, t) :: ks, post =>
    (n, extendTree f (⟨n, a, pre, ks ++ post⟩ :: cs) t)
      :: extendKids f cs a (pre ++ [(n, t)]) ks post
end

/-- The crumbs `cs` above the tree `t`. -/
def extendCrumbs (f : Zipper N A → B) (t : Tree N A) : List (Crumb N A) → List (Crumb N B)
  | [] => []
  | c :: cs =>
    { name := c.name
      value := f ⟨plug c t, cs⟩
      before := extendKids f cs c.value [] c.before ((c.name, t) :: c.after)
      after := extendKids f cs c.value (c.before ++ [(c.name, t)]) c.after [] }
      :: extendCrumbs f (plug c t) cs

namespace Zipper

/-- Goes by a `Nav`. -/
def go [DecidableEq N] (a : Nav N) (z : Zipper N A) : Option (Zipper N A) :=
  (ups a.ups z).bind (follow a.names)

def extract (z : Zipper N A) : A := z.focus.value

/-- By position in the lists of children, never by name. -/
def extend (f : Zipper N A → B) (z : Zipper N A) : Zipper N B :=
  ⟨extendTree f z.crumbs z.focus, extendCrumbs f z.focus z.crumbs⟩

def map (f : A → B) (z : Zipper N A) : Zipper N B :=
  ⟨z.focus.map f,
   z.crumbs.map fun c => ⟨c.name, f c.value, mapKids f c.before, mapKids f c.after⟩⟩

def replace (t : Tree N A) (z : Zipper N A) : Zipper N A := ⟨t, z.crumbs⟩

/-- Cancels the last `up` against the first name while that `up` left that name. -/
def reduceFrom [DecidableEq N] (z : Zipper N A) : Nat → List N → Nav N
  | k + 1, x :: xs =>
    if (z.crumbs[k]?).map Crumb.name = some x then reduceFrom z k xs else ⟨k + 1, x :: xs⟩
  | k, xs => ⟨k, xs⟩

def reduce [DecidableEq N] (z : Zipper N A) (a : Nav N) : Nav N := reduceFrom z a.ups a.names

/-- Adds the child after the others. The focus stays. -/
def insert [DecidableEq N] (n : N) (t : Tree N A) (z : Zipper N A) : Option (Zipper N A) :=
  if n ∈ names z.focus.children then none
  else some ⟨.node z.focus.value (z.focus.children ++ [(n, t)]), z.crumbs⟩

def remove (z : Zipper N A) : Option (Zipper N A) :=
  match z.crumbs with
  | [] => none
  | c :: cs => some ⟨.node c.value (c.before ++ c.after), cs⟩

/-- The focus itself is not a sibling, so its present name is accepted. -/
def rename [DecidableEq N] (n : N) (z : Zipper N A) : Option (Zipper N A) :=
  match z.crumbs with
  | [] => none
  | c :: cs =>
    if n ∈ names c.before ++ names c.after then none
    else some ⟨z.focus, { c with name := n } :: cs⟩

/-- Goes to the child at the index `i`. Used only to state S8 by position. -/
def downAt (i : Nat) (z : Zipper N A) : Option (Zipper N A) :=
  (z.focus.children[i]?).map fun p =>
    ⟨p.2, ⟨p.1, z.focus.value, z.focus.children.take i, z.focus.children.drop (i + 1)⟩
      :: z.crumbs⟩

def followAt : List Nat → Zipper N A → Option (Zipper N A)
  | [], z => some z
  | i :: is, z => (downAt i z).bind (followAt is)

end Zipper

/-- The subtree of `t` at the path `q`. -/
def subtreeAt [DecidableEq N] (q : List N) (t : Tree N A) : Option (Tree N A) :=
  (Zipper.follow q ⟨t, []⟩).map Zipper.focus

/-- What an entry says of itself: its value, and the names of its children in order. -/
def Tree.label (t : Tree N A) : A × List N := (t.value, names t.children)

/-- The names and the order of a tree, without its values. -/
def Tree.shape (t : Tree N A) : Tree N Unit := t.map fun _ => ()

/-! Decidability, for the examples. -/

mutual
def Tree.decEq [DecidableEq N] [DecidableEq A] : (s t : Tree N A) → Decidable (s = t)
  | .node a ks, .node b ls =>
    match decEq a b, kidsDecEq ks ls with
    | isTrue h, isTrue h' => isTrue (by rw [h, h'])
    | isFalse h, _ => isFalse (by intro e; cases e; exact h rfl)
    | _, isFalse h => isFalse (by intro e; cases e; exact h rfl)
def kidsDecEq [DecidableEq N] [DecidableEq A] :
    (ks ls : List (N × Tree N A)) → Decidable (ks = ls)
  | [], [] => isTrue rfl
  | [], _ :: _ => isFalse (by intro e; cases e)
  | _ :: _, [] => isFalse (by intro e; cases e)
  | (n, s) :: ks, (m, t) :: ls =>
    match decEq n m, Tree.decEq s t, kidsDecEq ks ls with
    | isTrue h, isTrue h', isTrue h'' => isTrue (by rw [h, h', h''])
    | isFalse h, _, _ => isFalse (by intro e; cases e; exact h rfl)
    | _, isFalse h, _ => isFalse (by intro e; cases e; exact h rfl)
    | _, _, isFalse h => isFalse (by intro e; cases e; exact h rfl)
end

instance [DecidableEq N] [DecidableEq A] : DecidableEq (Tree N A) := Tree.decEq
deriving instance DecidableEq for Crumb
deriving instance DecidableEq for Zipper

mutual
def Tree.decWF [DecidableEq N] : (t : Tree N A) → Decidable t.WF
  | .node _ ks =>
    match (inferInstance : Decidable (names ks).Nodup), kidsDecWF ks with
    | isTrue h, isTrue h' => isTrue (by unfold Tree.WF; exact ⟨h, h'⟩)
    | isFalse h, _ => isFalse (by unfold Tree.WF; exact fun e => h e.1)
    | _, isFalse h => isFalse (by unfold Tree.WF; exact fun e => h e.2)
def kidsDecWF [DecidableEq N] : (ks : List (N × Tree N A)) → Decidable (WFKids ks)
  | [] => isTrue (by unfold WFKids; trivial)
  | (_, t) :: ks =>
    match Tree.decWF t, kidsDecWF ks with
    | isTrue h, isTrue h' => isTrue (by unfold WFKids; exact ⟨h, h'⟩)
    | isFalse h, _ => isFalse (by unfold WFKids; exact fun e => h e.1)
    | _, isFalse h => isFalse (by unfold WFKids; exact fun e => h e.2)
end

instance [DecidableEq N] (t : Tree N A) : Decidable t.WF := Tree.decWF t
instance [DecidableEq N] (z : Zipper N A) : Decidable z.WF := Tree.decWF z.root

theorem Nav.canonical_iff (a : Nav N) (z : Zipper N A) :
    a.Canonical z ↔ a.ups = 0 ∨ a.names = [] ∨
      (z.crumbs[a.ups - 1]?).map Crumb.name ≠ a.names.head? := by
  obtain ⟨k, xs⟩ := a
  cases k <;> cases xs <;> simp [Nav.Canonical]

instance [DecidableEq N] (a : Nav N) (z : Zipper N A) : Decidable (a.Canonical z) :=
  decidable_of_iff _ (a.canonical_iff z).symm

end Hodos

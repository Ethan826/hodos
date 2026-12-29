import Zipper.Model

/-!
The statements S1 to S13 of `statements.md`, draft 2, before any proof. These are
not statements of that file: a name that ends in `_draft1`, `_pos`, `_reach`,
`_noWF`, `_comp`, or `_assoc`.
-/

namespace Hodos
open Zipper

universe u v w

def S1 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (n : N) (z y : Zipper N A),
  down n z = some y → up y = some z

def S2 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (n : N) (z y : Zipper N A),
  z.WF → up z = some y → z.path.getLast? = some n → down n y = some z

def S3 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (z y : Zipper N A),
  (∀ n, down n z = some y → y.root = z.root) ∧ (up z = some y → y.root = z.root)

def S4 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (z y : Zipper N A),
  (∀ n, down n z = some y → y.path = z.path ++ [n]) ∧
  (up z = some y → y.path = z.path.dropLast)

def S5 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (z : Zipper N A),
  follow [] z = some z ∧
  (∀ n, follow [n] z = down n z) ∧
  ∀ xs ys, follow (xs ++ ys) z = follow xs z >>= follow ys

def S6a : Prop := ∀ (N : Type u) (a b c : Nav N),
  (a.mul b).mul c = a.mul (b.mul c) ∧ Nav.one.mul a = a ∧ a.mul Nav.one = a

def S6b : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (a b : Nav N) (z y x : Zipper N A),
  go a z = some y → go b y = some x → go (a.mul b) z = some x

/-- The converse of S6b, for well-formed zippers. -/
def S6bConverse : Prop :=
  ∀ (N : Type u) (A : Type v) [DecidableEq N] (a b : Nav N) (z x : Zipper N A),
    z.WF → go (a.mul b) z = some x → ∃ y, go a z = some y ∧ go b y = some x

def S6c : Prop := ¬ S6bConverse.{0, 0}

def S7 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (z y : Zipper N A),
  z.WF → y.WF → z.root = y.root →
    ∃ a : Nav N, (a.Canonical z ∧ go a z = some y) ∧
      ∀ b : Nav N, b.Canonical z ∧ go b z = some y → b = a

def S7b : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (a : Nav N) (z y : Zipper N A),
  z.WF → go a z = some y → (reduce z a).Canonical z ∧ go (reduce z a) z = some y

/-- `·` and then `reduce z` composes canonical `Nav`s, as arrows of the category. -/
def S7b_comp : Prop :=
  ∀ (N : Type u) (A : Type v) [DecidableEq N] (a b c : Nav N) (z y x : Zipper N A),
    z.WF → go a z = some y → go b y = some x → c.Canonical z → go c z = some x →
      reduce z (a.mul b) = c

/-- That composition is associative. -/
def S7b_assoc : Prop :=
  ∀ (N : Type u) (A : Type v) [DecidableEq N] (a b c : Nav N) (z y x w : Zipper N A),
    z.WF → go a z = some y → go b y = some x → go c x = some w →
      reduce z ((reduce z (a.mul b)).mul c) = reduce z (a.mul (reduce y (b.mul c)))

/-- By path. It has no hypothesis `WF`. -/
def S8 : Prop := ∀ (N : Type u) (A : Type v) (B : Type w) [DecidableEq N]
    (f : Zipper N A → B) (z : Zipper N A),
  (∀ q, (focusAt q (extend f z)).map extract = (focusAt q z).map f) ∧
  (extend f z).root.shape = z.root.shape ∧
  (extend f z).path = z.path

/-- By position. The last part says that a list of positions reaches every place. -/
def S8_pos : Prop := ∀ (N : Type u) (A : Type v) (B : Type w)
    (f : Zipper N A → B) (z : Zipper N A),
  (∀ is, (followAt is (extend f z).top).map extract = (followAt is z.top).map f) ∧
  ∃ is, followAt is z.top = some z

/-- With `WF`, the path of a place reaches that place, so S8 speaks of every entry. -/
def S8_reach : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (z : Zipper N A),
  z.WF → focusAt z.path z = some z

def S9 : Prop := ∀ (N : Type u) (A : Type v) (B : Type w) (C : Type w)
    (f : Zipper N A → B) (g : Zipper N B → C) (h : A → B) (z : Zipper N A),
  extend extract z = z ∧
  extract (extend f z) = f z ∧
  extend g (extend f z) = extend (g ∘ extend f) z ∧
  Zipper.map h z = extend (h ∘ extract) z

def S10 : Prop := ∀ (N : Type u) (A : Type v) (t t' : Tree N A) (z : Zipper N A),
  replace z.focus z = z ∧ (replace t z).focus = t ∧ replace t' (replace t z) = replace t' z

/-- S11 of draft 1, sentence by sentence. The first contradicts the third. -/
def S11_draft1 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (t : Tree N A) (z : Zipper N A),
  z.WF →
  (∀ q, ¬ z.path <+: q → subtreeAt q (replace t z).root = subtreeAt q z.root) ∧
  (∀ r, subtreeAt (z.path ++ r) (replace t z).root = subtreeAt r t) ∧
  (∀ q, q <+: z.path → q ≠ z.path →
    (subtreeAt q z.root).isSome ∧
    (subtreeAt q (replace t z).root).map Tree.label = (subtreeAt q z.root).map Tree.label)

def S11 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (t : Tree N A) (z : Zipper N A),
  z.WF →
  (∀ q, ¬ z.path <+: q → ¬ q <+: z.path →
    subtreeAt q (replace t z).root = subtreeAt q z.root) ∧
  (∀ r, subtreeAt (z.path ++ r) (replace t z).root = subtreeAt r t) ∧
  (∀ q, q <+: z.path → q ≠ z.path →
    (subtreeAt q z.root).isSome ∧
    (subtreeAt q (replace t z).root).map Tree.label = (subtreeAt q z.root).map Tree.label)

def S12 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (n : N) (t : Tree N A)
    (z y : Zipper N A), z.WF →
  (t.WF → insert n t z = some y → y.WF) ∧
  (remove z = some y → y.WF) ∧
  (rename n z = some y → y.WF) ∧
  (t.WF → (replace t z).WF)

def S13 : Prop := ∀ (N : Type u) (A : Type v) [DecidableEq N] (n : N) (t : Tree N A)
    (z y : Zipper N A), insert n t z = some y → down n y >>= remove = some z

/-- Only the first and third parts of S11 hold without `WF`. -/
def S11_noWF : Prop :=
  ∀ (N : Type u) (A : Type v) [DecidableEq N] (t : Tree N A) (z : Zipper N A) (q : List N),
  (¬ z.path <+: q → ¬ q <+: z.path →
    subtreeAt q (replace t z).root = subtreeAt q z.root) ∧
  (q <+: z.path → q ≠ z.path →
    (subtreeAt q (replace t z).root).map Tree.label = (subtreeAt q z.root).map Tree.label)

end Hodos

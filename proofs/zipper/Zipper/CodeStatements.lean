import Zipper.Code

/-! The statements S20 and S21 of `statements.md`, draft 4, before any proof. -/

namespace Hodos
open Zipper

universe u v w x

/-- (a) `k` rounds are enough for `2 ^ k` items. -/
def S20a : Prop := ∀ (A : Type v) (B : Type u) (F : Type u → Type w)
    [Applicative F] [LawfulApplicative F] (f : A → F B) (items : List A) (k : Nat),
  traverseByAdding f items = traverseList f items ∧
  (items.length ≤ 2 ^ k → traversePairs k f items = traverseList f items)

/-- For any length: what `k` rounds give is the traversal of the first `2 ^ k` items. -/
def S20a_exact : Prop := ∀ (A : Type v) (B : Type u) (F : Type u → Type w)
    [Applicative F] [LawfulApplicative F] (f : A → F B) (items : List A) (k : Nat),
  traversePairs k f items = traverseList f (items.take (2 ^ k))

/-- (b) `fill` finds a value for each entry, since the results hold no `none`. -/
def S20b : Prop := ∀ (N : Type u) (A : Type v) (B : Type u) (F : Type u → Type w)
    [Applicative F] [LawfulApplicative F] (f : A → F B) (steps : Nat),
  (∀ t : Tree N A, t.size ≤ steps →
    valuesOf steps t = (t.traverse (B := B) collect).items ∧
    (fun bs : List B => t.fill steps bs) <$> traverseList f (valuesOf steps t) =
      (fun y : Tree N B => y.map some) <$> t.traverse f) ∧
  (∀ z : Zipper N A, z.root.size ≤ steps →
    (fun bs : List B => z.fill steps bs) <$> traverseList f (valuesOf steps z.root) =
      (fun y : Zipper N B => y.map some) <$> z.traverse f)

/--
Every list that comes out of `traverseList f items` has the length of `items`:
the whole effect is one that gives lists of that length only.
-/
def S20_length : Prop := ∀ (A : Type v) (B : Type u) (F : Type u → Type w)
    [Applicative F] [LawfulApplicative F] (f : A → F B) (items : List A),
  ∃ only : F { bs : List B // bs.length = items.length },
    Subtype.val <$> only = traverseList f items

/-- Both parts together: the code's `traverse` is the one of S14. -/
def S20 : Prop := ∀ (N : Type u) (A : Type v) (B : Type u) (F : Type u → Type w)
    [Applicative F] [LawfulApplicative F] (f : A → F B) (k : Nat),
  (∀ t : Tree N A, t.size ≤ 2 ^ k →
    t.traverseCode k f = (fun y : Tree N B => y.map some) <$> t.traverse f) ∧
  (∀ z : Zipper N A, z.root.size ≤ 2 ^ k →
    z.traverseCode k f = (fun y : Zipper N B => y.map some) <$> z.traverse f)

def S21 : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq N] [DecidableEq K]
    (key : N → K) (n : N) (t : Tree N A) (z y : Zipper N A), z.KeyWF key →
  z.WF ∧
  (insertByKey key n t z = some y →
    insert n t z = some y ∧ (t.KeyWF key → y.KeyWF key)) ∧
  (∀ old, (∀ c ∈ z.crumbs.head?, key old ∉ keys key (c.before ++ c.after)) →
    renameByKey key old n z = some y → rename n z = some y ∧ y.KeyWF key)

/-- The `down` of the code is that of the model. -/
def S21_down : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq N] [DecidableEq K]
    (key : N → K) (isSame : N → N → Bool) (n : N) (z : Zipper N A),
  Decides key isSame → z.KeyWF key → downByKey key isSame n z = down n z

/-- `insert` and `rename` of the code refuse a taken key, and nothing else. -/
def S21_refuses : Prop := ∀ (N : Type u) (A : Type v) (K : Type w) [DecidableEq K]
    (key : N → K) (n old : N) (t : Tree N A) (z : Zipper N A),
  (insertByKey key n t z = none ↔ key n ∈ keys key z.focus.children) ∧
  ∀ c cs, z.crumbs = c :: cs → key old ∉ keys key (c.before ++ c.after) →
    (renameByKey key old n z = none ↔ key n ∈ keys key (c.before ++ c.after))

end Hodos

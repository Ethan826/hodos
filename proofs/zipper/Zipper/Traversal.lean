import Zipper.Model

/-!
The model of `traverse`, `sequence`, and `edit`, with the applicatives that the
statements speak of. `F` takes types of one universe, so the names and the new
values share the universe `u`. The old values may be in any universe.
-/

namespace Hodos

universe u v w x
variable {N : Type u} {A : Type v} {B : Type u}

mutual
/-- The entry first, then what is below it, in order. -/
def Tree.traverse {F : Type u → Type w} [Applicative F] (f : A → F B) :
    Tree N A → F (Tree N B)
  | .node a ks => Tree.node <$> f a <*> traverseKids f ks
def traverseKids {F : Type u → Type w} [Applicative F] (f : A → F B) :
    List (N × Tree N A) → F (List (N × Tree N B))
  | [] => pure []
  | (n, t) :: ks => (fun t' ks' => (n, t') :: ks') <$> t.traverse f <*> traverseKids f ks
end

/-- `z` with one more crumb above all of its own. -/
def Zipper.under (z : Zipper N B) (c : Crumb N B) : Zipper N B := ⟨z.focus, z.crumbs ++ [c]⟩

/--
Takes the entries of one crumb around those of `inner`: the parent, the siblings
before, `inner`, and the siblings after.
-/
def traverseCrumb {F : Type u → Type w} [Applicative F] (f : A → F B) (c : Crumb N A)
    (inner : F (Zipper N B)) : F (Zipper N B) :=
  (fun a before z after => z.under ⟨c.name, a, before, after⟩) <$>
    f c.value <*> traverseKids f c.before <*> inner <*> traverseKids f c.after

/-- The crumbs from the nearest to the root, each around what is inside it. -/
def traverseCrumbs {F : Type u → Type w} [Applicative F] (f : A → F B) :
    List (Crumb N A) → F (Zipper N B) → F (Zipper N B)
  | [], inner => inner
  | c :: cs, inner => traverseCrumbs f cs (traverseCrumb f c inner)

namespace Zipper

/-- Takes the entries in the order of the whole tree, wherever the focus is. -/
def traverse {F : Type u → Type w} [Applicative F] (f : A → F B) (z : Zipper N A) :
    F (Zipper N B) :=
  traverseCrumbs f z.crumbs ((fun t => ⟨t, []⟩) <$> z.focus.traverse f)

def sequence {F : Type u → Type w} [Applicative F] (z : Zipper N (F B)) : F (Zipper N B) :=
  z.traverse id

/-- Changes the value at the focus only. -/
def edit (f : A → A) (z : Zipper N A) : Zipper N A :=
  ⟨.node (f z.focus.value) z.focus.children, z.crumbs⟩

end Zipper

def Tree.sequence {F : Type u → Type w} [Applicative F] (t : Tree N (F B)) : F (Tree N B) :=
  t.traverse id

/-- The composition of two applicatives, `F` outside. -/
structure Comp (F : Type u → Type w) (G : Type x → Type u) (X : Type x) where
  run : F (G X)

instance {F : Type u → Type w} {G : Type x → Type u} [Applicative F] [Applicative G] :
    Applicative (Comp F G) where
  map g c := ⟨(g <$> ·) <$> c.run⟩
  pure a := ⟨pure (pure a)⟩
  seq g c := ⟨(· <*> ·) <$> g.run <*> (c ()).run⟩

/-- A morphism of applicatives: it keeps `pure` and `<*>`. -/
structure Morphism (F : Type u → Type w) (G : Type u → Type x) [Applicative F] [Applicative G]
    where
  app : {X : Type u} → F X → G X
  app_pure : ∀ {X : Type u} (a : X), app (pure a : F X) = pure a
  app_seq : ∀ {X Y : Type u} (g : F (X → Y)) (a : F X), app (g <*> a) = app g <*> app a

/-- The applicative that collects a list. It holds no `X`, and it is not a monad. -/
structure Collect (C : Type w) (X : Type u) where
  items : List C
deriving DecidableEq

instance {C : Type w} : Applicative (Collect.{u, w} C) where
  map _ c := ⟨c.items⟩
  pure _ := ⟨[]⟩
  seq g c := ⟨g.items ++ (c ()).items⟩

/-- Collects one item. -/
def collect {C : Type w} {X : Type u} (c : C) : Collect C X := ⟨[c]⟩

end Hodos

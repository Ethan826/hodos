import Zipper.Enumerate

/-!
The statements, tried on every small tree before any proof. `#guard` runs the
interpreter, so this file is a search within bounds and proves nothing.
-/

namespace Hodos.Trials
open Zipper Enumerate

def allPlaces (size : Nat) : List Z := (treesUpTo size).flatMap places
def small : List Z := allPlaces 3
def larger : List Z := allPlaces 4
def goodOnes (zs : List Z) : List Z := zs.filter fun z => z.WF
def extras : List T := [.node 9 [], .node 9 [("a", .node 8 []), ("b", .node 7 [])]]
def longer : List (List String) := paths ++ paths.flatMap fun p => nameList.map fun n => p ++ [n]

#guard (treesUpTo 4).length = 714
#guard larger.length = 2770

def s1 (z : Z) : Bool := nameList.all fun n => (down n z).all fun y => up y == some z
def s2 (z : Z) : Bool := (up z).all fun y => z.path.getLast?.all fun n => down n y == some z
def s3 (z : Z) : Bool :=
  (nameList.all fun n => (down n z).all fun y => y.root == z.root) &&
  (up z).all fun y => y.root == z.root
def s4 (z : Z) : Bool :=
  (nameList.all fun n => (down n z).all fun y => y.path == z.path ++ [n]) &&
  (up z).all fun y => y.path == z.path.dropLast
def s5 (z : Z) : Bool :=
  paths.all fun p => paths.all fun q => follow (p ++ q) z == (follow p z).bind (follow q)
def s6b (z : Z) : Bool := navs.all fun a => navs.all fun b =>
  ((go a z).bind (go b)).all fun x => go (a.mul b) z == some x
def s6bConverse (z : Z) : Bool := navs.all fun a => navs.all fun b =>
  (go (a.mul b) z).all fun x => (go a z).bind (go b) == some x
/-- Trees of three entries have a depth of two, so `navs` holds every candidate. -/
def s7 (t : T) : Bool := (places t).all fun z => (places t).all fun y =>
  (navs.filter fun a => decide (a.Canonical z) && go a z == some y).length == 1
def s7b (z : Z) : Bool := navs.all fun a => (go a z).all fun y =>
  decide ((reduce z a).Canonical z) && go (reduce z a) z == some y
def s8 (z : Z) : Bool :=
  (longer.all fun q => (focusAt q (extend view z)).map extract == (focusAt q z).map view) &&
  (extend view z).root.shape == z.root.shape && (extend view z).path == z.path
def s8reach (z : Z) : Bool := focusAt z.path z == some z
def s9 (z : Z) : Bool :=
  let g : Zipper String String → String := fun y => "/".intercalate y.path ++ preorder y.root
  extend extract z == z && extract (extend view z) == view z &&
  extend g (extend view z) == extend (g ∘ extend view) z &&
  Zipper.map (· + 5) z == extend ((· + 5) ∘ extract) z
def s11First (z : Z) : Bool := extras.all fun t => longer.all fun q =>
  z.path.isPrefixOf q || subtreeAt q (replace t z).root == subtreeAt q z.root
def s11Apart (z : Z) : Bool := extras.all fun t => longer.all fun q =>
  z.path.isPrefixOf q || q.isPrefixOf z.path ||
    subtreeAt q (replace t z).root == subtreeAt q z.root
def s11Below (z : Z) : Bool := extras.all fun t => paths.all fun r =>
  subtreeAt (z.path ++ r) (replace t z).root == subtreeAt r t
def s11Above (z : Z) : Bool := extras.all fun t => longer.all fun q =>
  !q.isPrefixOf z.path || q == z.path ||
    (subtreeAt q (replace t z).root).map Tree.label == (subtreeAt q z.root).map Tree.label
def s12 (z : Z) : Bool := extras.all fun t => (replace t z).WF && (remove z).all (·.WF) &&
  nameList.all fun n => (insert n t z).all (·.WF) && (rename n z).all (·.WF)
def s13 (z : Z) : Bool := extras.all fun t => nameList.all fun n =>
  (insert n t z).all fun y => (down n y).bind remove == some z

#guard larger.all s1
#guard (goodOnes larger).all s2
#guard !(small.all s2)
#guard larger.all s3
#guard larger.all s4
#guard larger.all s5
#guard navs.all fun a => navs.all fun b => navs.all fun c =>
  (a.mul b).mul c == a.mul (b.mul c) && Nav.one.mul a == a && a.mul Nav.one == a
#guard small.all s6b
#guard !((goodOnes small).all s6bConverse)
#guard ((treesUpTo 3).filter fun t => t.WF).all s7
#guard !((treesUpTo 3).all s7)
#guard (goodOnes larger).all s7b
#guard !(small.all s7b)
#guard small.all s8
#guard (goodOnes larger).all s8reach
#guard !(small.all s8reach)
#guard small.all s9
#guard !((goodOnes small).all s11First)
#guard small.all s11Apart
#guard (goodOnes small).all s11Below
#guard !(small.all s11Below)
#guard small.all s11Above
#guard (goodOnes small).all s12
#guard !(small.all s12)
#guard small.all s13

end Hodos.Trials

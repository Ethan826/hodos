import Zipper.Statements

/-! Every tree up to a size over two names and two values, for the trials and `Compare`. -/

namespace Hodos.Enumerate
open Zipper

abbrev T := Tree String Nat
abbrev Z := Hodos.Zipper String Nat

def nameList : List String := ["a", "b"]
def valueList : List Nat := [0, 1]

/-- Every list of named trees with `size` entries in all. `fuel` is at least `size`. -/
def forests : (fuel size : Nat) → List (List (String × T))
  | _, 0 => [[]]
  | 0, _ + 1 => []
  | fuel + 1, size + 1 =>
    (List.range (size + 1)).flatMap fun below =>
      let trees := valueList.flatMap fun v => (forests fuel below).map (Tree.node v)
      let rests := forests fuel (size - below)
      nameList.flatMap fun n => trees.flatMap fun t => rests.map fun r => (n, t) :: r

/-- Every tree with exactly `size` entries, well formed or not. -/
def treesOf : Nat → List T
  | 0 => []
  | size + 1 => valueList.flatMap fun v => (forests size size).map (Tree.node v)

def treesUpTo (size : Nat) : List T := (List.range (size + 1)).flatMap treesOf

/-- `z` and every place below it, in preorder, by position. -/
partial def placesFrom (z : Z) : List Z :=
  z :: (List.range z.focus.children.length).flatMap fun i =>
    ((downAt i z).map placesFrom).getD []

def places (t : T) : List Z := placesFrom ⟨t, []⟩

def paths : List (List String) :=
  [[]] ++ nameList.map ([·]) ++ nameList.flatMap fun m => nameList.map fun n => [m, n]

def navs : List (Nav String) :=
  (List.range 3).flatMap fun k => paths.map fun xs => ⟨k, xs⟩

/-- The positions from the root to the focus. With the root they fix the zipper. -/
def position (z : Zipper String A) : List Nat := (z.crumbs.map (·.before.length)).reverse

mutual
def preorder [ToString A] : Tree String A → String
  | .node v ks => toString v ++ preorderKids ks
def preorderKids [ToString A] : List (String × Tree String A) → String
  | [] => ""
  | (_, t) :: ks => preorder t ++ preorderKids ks
end

/-- The function given to `extend`. It sees the path, the subtree, and the whole tree. -/
def view (z : Z) : String :=
  "/".intercalate z.path ++ "|" ++ preorder z.focus ++ "|" ++ preorder z.root

end Hodos.Enumerate

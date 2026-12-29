import Zipper.Enumerate

/-!
Prints what the model does, as JSON, for a comparison with the TypeScript.
The argument is the greatest number of entries in a tree, and 4 without one.

tree      [value, [[name, tree], ...]]
zipper    [positions from the root to the focus, whole tree], or null
A move leaves the tree as it is (S3), so a move prints only the positions.
-/

namespace Hodos.Compare
open Zipper Enumerate

def commas (xs : List String) : String := ",".intercalate xs
def arr (xs : List String) : String := "[" ++ commas xs ++ "]"
def obj (xs : List (String × String)) : String :=
  "{" ++ commas (xs.map fun p => "\"" ++ p.1 ++ "\":" ++ p.2) ++ "}"
/-- Every string here is made of letters, digits, `/`, and `|`. -/
def str (s : String) : String := "\"" ++ s ++ "\""
def opt (f : α → String) (x : Option α) : String := (x.map f).getD "null"

mutual
def tree (f : A → String) : Tree String A → String
  | .node v ks => "[" ++ f v ++ ",[" ++ commas (kids f ks) ++ "]]"
def kids (f : A → String) : List (String × Tree String A) → List String
  | [] => []
  | (n, t) :: ks => ("[" ++ str n ++ "," ++ tree f t ++ "]") :: kids f ks
end

def positions (z : Zipper String A) : String := arr ((position z).map toString)
def zipper (f : A → String) (z : Zipper String A) : String :=
  arr [positions z, tree f z.root]
def num (z : Option Z) : String := opt (zipper toString) z
def pathOf (z : Zipper String A) : String := arr (z.path.map str)
def navKey (a : Nav String) : String := toString a.ups ++ "|" ++ "/".intercalate a.names

/-- The tree that `insert` and `replace` put in. -/
def given : T := .node 9 [("a", .node 8 [])]
def byName (f : String → String) : String := obj (nameList.map fun n => (n, f n))
/-- The `Nav`s with an `up`. `follow` prints the others. -/
def upward : List (Nav String) := navs.filter (·.ups > 0)

def place (z : Z) : String := obj [
  ("at", positions z),
  ("path", pathOf z),
  ("extract", toString (extract z)),
  ("up", opt positions (up z)),
  ("down", byName fun n => opt positions (down n z)),
  ("follow", obj (paths.map fun p => ("/".intercalate p, opt positions (follow p z)))),
  ("go", obj (upward.map fun a => (navKey a, opt positions (go a z)))),
  ("reduce", obj ((upward.filter fun a => reduce z a ≠ a).map fun a =>
    (navKey a, str (navKey (reduce z a))))),
  ("extend", zipper str (extend view z)),
  ("map", zipper toString (Zipper.map (· + 5) z)),
  ("replace", zipper toString (replace given z)),
  ("insert", byName fun n => num (insert n given z)),
  ("remove", num (remove z)),
  ("rename", byName fun n => num (rename n z))]

def case (t : T) : String := obj [
  ("tree", tree toString t),
  ("wf", if t.WF then "true" else "false"),
  ("places", arr ((places t).map place))]

def products : String := arr (navs.flatMap fun a => navs.map fun b =>
  arr [str (navKey a), str (navKey b), str (navKey (a.mul b))])

end Hodos.Compare

open Hodos.Compare Hodos.Enumerate in
def main (args : List String) : IO Unit := do
  let size := (args.head?.bind String.toNat?).getD 4
  let trees := treesUpTo size
  let good := trees.filter fun t => t.WF
  let count (ts : List T) := toString (ts.flatMap places).length
  IO.println <| "{" ++ commas [
    "\"size\":" ++ toString size,
    "\"trees\":" ++ toString trees.length,
    "\"places\":" ++ count trees,
    "\"wellFormedTrees\":" ++ toString good.length,
    "\"wellFormedPlaces\":" ++ count good,
    "\"given\":" ++ tree toString given,
    "\"products\":" ++ products] ++ ",\"cases\":["
  let rec go : List T → IO Unit
    | [] => pure ()
    | [t] => IO.println (case t)
    | t :: ts => do IO.println (case t ++ ","); go ts
  go trees
  IO.println "]}"

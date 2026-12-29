import Zipper.Enumerate
import Zipper.TraversalTrials

/-!
Prints `traverse` and `edit` as JSON, for a comparison with the TypeScript.
The argument is the greatest number of entries in a tree, and 4 without one.

tree      [value, [[name, tree], ...]]
zipper    [positions from the root to the focus, whole tree]
position  the indexes from the root to an entry, such as [0, 1]
taken     the positions in the order in which `f` is run on the entries
fails     for each entry in turn, a run in which `f` fails at that entry only
-/

namespace Hodos.Compare2
open Zipper Enumerate Trials

def commas (xs : List String) : String := ",".intercalate xs
def arr (xs : List String) : String := "[" ++ commas xs ++ "]"
def obj (xs : List (String × String)) : String :=
  "{" ++ commas (xs.map fun p => "\"" ++ p.1 ++ "\":" ++ p.2) ++ "}"

mutual
def tree (f : A → String) : Tree String A → String
  | .node v ks => "[" ++ f v ++ ",[" ++ commas (kids f ks) ++ "]]"
def kids (f : A → String) : List (String × Tree String A) → List String
  | [] => []
  | (n, t) :: ks => ("[\"" ++ n ++ "\"," ++ tree f t ++ "]") :: kids f ks
end

def pos (p : P) : String := arr (p.map toString)
def zipper (z : Zipper String Nat) : String := arr [pos (position z), tree toString z.root]

/-- Gives each entry its place in the order, from 0. -/
def count (_ : Nat) : StateM Nat Nat := modifyGet fun k => (k, k + 1)

def failure (z : Z) (bad : P) : String :=
  match failsAt bad (marked z) with
  | (.error p, log) => obj [("at", pos bad), ("error", pos p), ("taken", arr (log.map pos))]
  | (.ok _, log) => obj [("at", pos bad), ("error", "null"), ("taken", arr (log.map pos))]

def place (z : Z) : String :=
  let order := ((marked z).traverse (B := Nat) collect).items
  obj [
    ("at", pos (position z)),
    ("taken", arr (order.map pos)),
    ("values", arr ((z.traverse (B := Nat) collect).items.map toString)),
    ("counted", zipper ((z.traverse count).run 0).1),
    ("succeeds", match z.traverse (fun a => (.ok (a + 5) : Except P Nat)) with
      | .ok y => zipper y
      | .error _ => "null"),
    ("fails", arr (order.map (failure z))),
    ("edit", zipper (edit (· + 5) z))]

def case (t : T) : String := obj [
  ("tree", tree toString t),
  ("wf", if t.WF then "true" else "false"),
  ("places", arr ((places t).map place))]

end Hodos.Compare2

open Hodos.Compare2 Hodos.Enumerate in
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
    "\"wellFormedPlaces\":" ++ count good] ++ ",\"cases\":["
  let rec go : List T → IO Unit
    | [] => pure ()
    | [t] => IO.println (case t)
    | t :: ts => do IO.println (case t ++ ","); go ts
  go trees
  IO.println "]}"

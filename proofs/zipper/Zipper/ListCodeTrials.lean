import Zipper.ListCodeStatements
import Zipper.CodeTrials

/-! S24, S25, and S26, tried on small cases before any proof. A search within bounds. -/

namespace Hodos.ListCode.Trials
open Zipper Enumerate

/-- Counts up to `size`, and then stops. -/
def countTo (size n : Nat) : Option (Nat × Nat) := if n < size then some (n * n, n + 1) else none

/-- The same, and it writes down each state for which it is called. -/
def countToLogged (size n : Nat) : StateM (List Nat) (Option (Nat × Nat)) :=
  fun log => (countTo size n, log ++ [n])

/-- Each number of doublings up to 5, and each length up to 34. -/
def t24 : Bool := (List.range 6).all fun k => (List.range 35).all fun size =>
  let whole := (List.range size).map fun n => n * n
  doubled k (countTo size) 0 == loop (countTo size) (2 ^ k) 0 &&
  unfold k (countTo size) 0 == whole.take (2 ^ k) &&
  (doubledM.{0, 0} k (countToLogged size) 0 []).run ==
    (loopM.{0, 0} (countToLogged size) (2 ^ k) 0 []).run

def failAt (bad n : Nat) : Except Nat Nat := if n % 7 = bad then .error n else .ok (n + 1)

/-- With a failure at each of the first items, a second one later, or none. -/
def t25 : Bool := (List.range 5).all fun k => (List.range 20).all fun size =>
  (List.range 8).all fun bad =>
    let items := List.range size
    let seen := items.take (2 ^ k)
    let run := (traverseResultsM k (logged (failAt bad)) items).run []
    let usual := traverseList (failAt bad) seen
    let asked := match usual with
      | .ok _ => seen
      | .error e => List.range (e + 1)
    run.1.toOption == usual.toOption && failureOf run.1 == failureOf usual && run.2 == asked &&
      (traverseResults k (failAt bad) items).toOption == usual.toOption

/-- `view` sees the path, the tree below, and the whole tree. -/
def t26 (k : Nat) (z : Z) : Bool :=
  let size := z.root.size
  let values := List.range size
  extend k view z == Zipper.extend view z &&
  map k (· + 5) z == Zipper.map (· + 5) z &&
  rebuildStrict k (fun stop => some (view stop.zipper)) z == some (extend k view z) &&
  (rebuildStrict k (fun stop => values[stop.order]?) z).map (Zipper.map some) ==
    some (fill k z values) &&
  valuesOf k z == Hodos.valuesOf (2 ^ k) z.root &&
  fill k z values == Zipper.fill (2 ^ k) z values

#guard t24
#guard t25
#guard ((treesUpTo 4).flatMap places).length > 2000
#guard ((treesUpTo 4).flatMap places).all (t26 2)
#guard !((treesUpTo 4).flatMap places).all (t26 1)

end Hodos.ListCode.Trials

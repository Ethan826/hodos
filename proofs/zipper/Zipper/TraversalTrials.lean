import Zipper.TraversalStatements
import Zipper.Trials

/-! S14 to S18, tried on every small tree before any proof. A search within bounds. -/

namespace Hodos.Trials
open Zipper Enumerate

abbrev P := List Nat
/-- Every entry holds its position, so that equal values cannot hide an order. -/
def marked (z : Z) : Zipper String P := extend position z

def allPositions (z : Zipper String P) : List P := (placesFrom z.top).map position
where
  placesFrom (z : Zipper String P) : List (Zipper String P) := go 5 z
  go : Nat → Zipper String P → List (Zipper String P)
    | 0, _ => []
    | k + 1, z => z :: (List.range z.focus.children.length).flatMap fun i =>
        ((downAt i z).map (go k)).getD []

/-- Logs each entry, and fails at `bad`. -/
abbrev Run := ExceptT P (StateM (List P))
def visit (bad : P) (p : P) : Run Nat := do
  modify (· ++ [p])
  if p = bad then throw p else pure p.length

def failsAt (bad : P) (z : Zipper String P) : Except P (Zipper String Nat) × List P :=
  (z.traverse (visit bad)).run.run []

def t14id (z : Z) : Bool := (z.traverse (F := Id) fun a => pure a).run == z
def t14map (z : Z) : Bool :=
  (z.traverse (F := Id) fun a => pure (a + 5)).run == Zipper.map (· + 5) z
def noted (p : P) : StateM (List P) P := modifyGet fun log => (7 :: p, log ++ [p])
def deep (p : P) : Except P Nat := if p.length = 3 then .error p else .ok p.length
/-- A log outside, and a failure inside. -/
def t14comp (z : Z) : Bool :=
  let one := ((marked z).traverse fun p => Comp.mk (deep <$> noted p)).run.run []
  let two := (Zipper.traverse deep <$> (marked z).traverse noted).run []
  one.2 == two.2 && one.1.toOption == two.1.toOption &&
    (one.1.toOption.isSome || (match one.1, two.1 with
      | .error p, .error q => p == q
      | _, _ => false))
def t14nat (z : Z) : Bool :=
  let f : Nat → Except Nat Nat := fun a => if a = 1 then .error a else .ok a
  (z.traverse f).toOption == z.traverse fun a => (f a).toOption
def t14seq (z : Z) : Bool :=
  let f : Nat → Option Nat := fun a => if a = 1 then none else some (a + 5)
  z.traverse f == (Zipper.map f z).sequence
def t15 (z : Z) : Bool :=
  ((marked z).traverse (B := Nat) collect).items ==
    ((marked z).root.traverse (B := Nat) collect).items &&
  root <$> z.traverse (some ∘ (· + 5)) == z.root.traverse (some ∘ (· + 5))
def t16 (z : Z) : Bool :=
  let ps := ((marked z).traverse (B := Nat) collect).items
  ps == allPositions (marked z) && ps.length == ps.eraseDups.length &&
  (ps.zip ps.tail).all fun p => decide (p.1 < p.2)
def t17 (z : Z) : Bool :=
  z.traverse (fun a => (some (a + 5) : Option Nat)) == some (Zipper.map (· + 5) z)
/-- A failure at an entry stops there, after all the entries before it. -/
def t16fails (z : Z) : Bool := (allPositions (marked z)).all fun bad =>
  let r := failsAt bad (marked z)
  r.2 == (allPositions (marked z)).takeWhile (· ≠ bad) ++ [bad] &&
    match r.1 with | .error p => p == bad | .ok _ => false
def t18 (z : Z) : Bool :=
  edit id z == z && edit (· * 3) (edit (· + 5) z) == edit ((· * 3) ∘ (· + 5)) z &&
  extract (edit (· + 5) z) == extract z + 5 && (edit (· + 5) z).path == z.path &&
  (edit (· + 5) z).root.shape == z.root.shape && (!z.WF || (edit (· + 5) z).WF)

#guard larger.all t14id
#guard larger.all t14map
#guard larger.all t14comp
#guard larger.all t14nat
#guard larger.all t14seq
#guard larger.all t15
#guard larger.all t16
#guard larger.all t16fails
#guard larger.all t17
#guard larger.all t18

end Hodos.Trials

import Zipper.CodeStatements
import Zipper.TraversalTrials

/-! S20 and S21, tried on small lists and trees before any proof. A search within bounds. -/

namespace Hodos.Trials
open Zipper Enumerate

/-- Logs each item, and fails at `bad`. -/
def step (bad n : Nat) : ExceptT Nat (StateM (List Nat)) Nat := do
  modify (· ++ [n])
  if n = bad then throw n else pure (n + 1)

def sameList (k size bad : Nat) : Bool :=
  let items := List.range size
  let run := fun (x : ExceptT Nat (StateM (List Nat)) (List Nat)) => x.run.run []
  let usual := run (traverseList (step bad) (items.take (2 ^ k)))
  let pairs := run (traversePairs k (step bad) items)
  let adding := run (traverseByAdding (step bad) (items.take (2 ^ k)))
  pairs.2 == usual.2 && pairs.1.toOption == usual.1.toOption &&
    adding.2 == usual.2 && adding.1.toOption == usual.1.toOption

/-- Each length up to 40, and each number of rounds up to 6, enough or not. -/
def t20a : Bool := (List.range 41).all fun size => (List.range 7).all fun k =>
  [0, 1, 5, size / 2, size - 1, size].all (sameList k size)

def t20b (z : Z) : Bool :=
  let m := marked z
  valuesOf 8 m.root == allPositions m &&
  ([9] :: allPositions m).all fun bad =>
    let code := (m.traverseCode 3 (visit bad)).run.run []
    let model := ((fun y : Zipper String Nat => y.map some) <$> m.traverse (visit bad)).run.run []
    let codeTree := (m.root.traverseCode 3 (visit bad)).run.run []
    let modelTree := ((fun y : Tree String Nat => y.map some) <$>
      m.root.traverse (visit bad)).run.run []
    code.2 == model.2 && code.1.toOption == model.1.toOption &&
      codeTree.2 == modelTree.2 && codeTree.1.toOption == modelTree.1.toOption

/-- `"a"` and `"b"` have keys of their own, and `"p"` and `"q"` share one. -/
def keyOf (n : String) : Nat := if n = "a" then 0 else if n = "b" then 1 else 2
def same (m n : String) : Bool := m == n
def askedNames : List String := ["a", "b", "p", "q"]
/-- Every tree with `"b"` in some places turned into `"p"` or `"q"`, by position. -/
partial def respell (flip : Nat) : T → T
  | .node v ks => .node v (ks.zipIdx.map fun ((n, t), i) =>
      (if n = "b" then (if (i + flip) % 2 = 0 then "p" else "q") else n, respell (flip + 1) t))
def keyPlaces : List Z := (treesUpTo 4).flatMap fun t =>
  [t, respell 0 t, respell 1 t].flatMap places

mutual
def keyGood : T → Bool
  | .node _ ks => decide (keys keyOf ks).Nodup && keyGoodKids ks
def keyGoodKids : List (String × T) → Bool
  | [] => true
  | (_, t) :: ks => keyGood t && keyGoodKids ks
end

def t21 (z : Z) : Bool := askedNames.all fun n =>
  downByKey keyOf same n z == down n z && z.WF &&
  (insertByKey keyOf n (.node 9 []) z).all (fun y =>
    insert n (.node 9 []) z == some y && keyGood y.root) &&
  askedNames.all fun old =>
    match z.crumbs with
    | [] => renameByKey keyOf old n z == none
    | c :: _ => keyOf old ∈ keys keyOf (c.before ++ c.after) ||
      ((renameByKey keyOf old n z).all fun y => rename n z == some y && keyGood y.root) &&
        (renameByKey keyOf old n z).isNone == decide (keyOf n ∈ keys keyOf (c.before ++ c.after))

#guard t20a
#guard larger.all t20b
#guard (keyPlaces.filter fun z => keyGood z.root).length > 3000
#guard (keyPlaces.filter fun z => keyGood z.root).all t21
#guard !(keyPlaces.all t21)

end Hodos.Trials

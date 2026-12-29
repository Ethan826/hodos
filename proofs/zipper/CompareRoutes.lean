import Zipper.CodeExamples

/-!
Prints what the model does for trees of routes, as JSON, for a comparison with
the TypeScript. The argument is the greatest number of entries in a tree, and 4
without one. The names are the pieces of `CodeExamples.lean`, and `down`,
`insert`, and `rename` are those of S21, which find a name by its key.

names     the fixed names and the parameters, by the label that stands for each
tree      [value, [[label, tree], ...]], where no value comes twice
zipper    [positions from the root to the focus, whole tree]
refusal   the failure that the library has to give, with its code
wf        whether every folder has distinct keys. If not, `refused` says why
fails     for each value in turn, a run in which the step fails at it only
again     after `rename` to the first label, `rename` to each name in order:
          null if it gives what the second `rename` alone gives
-/

namespace Hodos.CompareRoutes
open Zipper Examples

abbrev T := Tree Piece Nat
abbrev Z := Hodos.Zipper Piece Nat

/--
A parameter has a name and a conversion. The fixed names are the texts `id` and
`:id`, which only a kind of name keeps apart from the parameter `id`.
-/
def nameList : List (String × Piece) := [
  ("id", .fixed ⟨"id", by decide⟩),
  (":id", .fixed ⟨":id", by decide⟩),
  ("id0", .parameter "id" 0),
  ("id1", .parameter "id" 1),
  ("x0", .parameter "x" 0)]

def label (n : Piece) : String := ((nameList.find? (·.2 = n)).map Prod.fst).getD "?"

/-! ## Every tree up to a size -/

/-- Every list of named trees with `size` entries in all. `fuel` is at least `size`. -/
def forests : (fuel size : Nat) → List (List (Piece × T))
  | _, 0 => [[]]
  | 0, _ + 1 => []
  | fuel + 1, size + 1 =>
    (List.range (size + 1)).flatMap fun below =>
      let trees := (forests fuel below).map (Tree.node 0)
      let rests := forests fuel (size - below)
      nameList.flatMap fun n => trees.flatMap fun t => rests.map fun r => (n.2, t) :: r

/-- 2, 0, 3, 1: another order than that of the entries, so nothing passes by sorting. -/
def valueAt (order : Nat) : Nat := (order * 3 + 2) % 5

def numbered (t : T) : T :=
  ((t.traverse fun _ => (modifyGet fun k => (valueAt k, k + 1) : StateM Nat Nat)).run 0).1

/-- Every tree with 1 to `size` entries, those with a key twice included. -/
def treesUpTo (size : Nat) : List T :=
  (List.range size).flatMap fun below => (forests below below).map (numbered ∘ Tree.node 0)

/-- `z` and every place below it, in preorder, by position. -/
partial def placesFrom (z : Z) : List Z :=
  z :: (List.range z.focus.children.length).flatMap fun i =>
    ((downAt i z).map placesFrom).getD []

def places (t : T) : List Z := placesFrom ⟨t, []⟩

/-- Distinct keys at every level, decided through `keyWF_iff`. -/
instance (t : T) : Decidable (t.KeyWF pieceKey) :=
  decidable_of_iff _ (keyWF_iff pieceKey t).symm

/-! ## JSON -/

def commas (xs : List String) : String := ",".intercalate xs
def arr (xs : List String) : String := "[" ++ commas xs ++ "]"
def obj (xs : List (String × String)) : String :=
  "{" ++ commas (xs.map fun p => "\"" ++ p.1 ++ "\":" ++ p.2) ++ "}"
/-- Every string here is made of letters, digits, `/`, `|`, `:`, and `-`. -/
def str (s : String) : String := "\"" ++ s ++ "\""

mutual
def tree (f : A → String) : Tree Piece A → String
  | .node v ks => "[" ++ f v ++ ",[" ++ commas (kids f ks) ++ "]]"
def kids (f : A → String) : List (Piece × Tree Piece A) → List String
  | [] => []
  | (n, t) :: ks => ("[" ++ str (label n) ++ "," ++ tree f t ++ "]") :: kids f ks
end

def positions (z : Hodos.Zipper Piece A) : String := arr (z.indexes.map toString)
def zipper (f : A → String) (z : Hodos.Zipper Piece A) : String := arr [positions z, tree f z.root]

/-! ## Refusals -/

def failure (code : String) : String := obj [("code", str code)]
def second (m n : String) : String :=
  obj [("code", str "SecondParameter"), ("names", arr [str m, str n])]

/-- Why `n` cannot stand beside `m`, which has the same key. -/
def clash (m n : Piece) (otherwise : String) : String :=
  match m, n with
  | .parameter m _, .parameter n _ => second m n
  | _, _ => otherwise

/-- Why `n` cannot stand among `ks`, one of which has its key. -/
def taken (n : Piece) (ks : List (Piece × T)) : String :=
  match (positionOfKey pieceKey (pieceKey n) ks).bind (ks[·]?) with
  | some m => clash m.1 n (failure "NameTaken")
  | none => failure "none"

/-- The first name of a folder whose key comes again, and the next with that key. -/
def refusedFolder (start : Nat) : List (Piece × T) → Option String
  | [] => none
  | (m, _) :: ks =>
    match ks.find? fun p => pieceKey p.1 = pieceKey m with
    | some p => some (clash m p.1
        (obj [("code", str "RepeatedName"), ("position", toString start)]))
    | none => refusedFolder (start + 1) ks

mutual
/-- The first failure of a program that makes the trees below an entry before the entry. -/
def refused : T → Option String
  | .node _ ks => (refusedKids ks).or (refusedFolder 0 ks)
def refusedKids : List (Piece × T) → Option String
  | [] => none
  | (_, t) :: ks => (refused t).or (refusedKids ks)
end

/-! ## The operations -/

def goDown (n : Piece) (z : Z) : Option Z := downByKey pieceKey pieceSame n z
def put (n : Piece) (t : T) (z : Z) : Option Z := insertByKey pieceKey n t z
/-- `old` is the name of the focus in the folder as it was on the way down. -/
def renameFrom (old : Option Piece) (n : Piece) (z : Z) : Option Z :=
  old.bind fun old => renameByKey pieceKey old n z

def nameOf (z : Z) : Option Piece := z.crumbs.head?.map Crumb.name
def siblings (z : Z) : List (Piece × T) :=
  (z.crumbs.head?.map fun c => c.before ++ c.after).getD []

/-- The tree that `insert` and `replace` put in. -/
def given : T := .node 9 [(.parameter "id" 1, .node 8 [])]

mutual
def preorder : T → String
  | .node v ks => toString v ++ preorderKids ks
def preorderKids : List (Piece × T) → String
  | [] => ""
  | (_, t) :: ks => preorder t ++ preorderKids ks
end

/--
The function given to `extend`: the path, the subtree, the whole tree, the value
above, and the value below each name.
-/
def view (z : Z) : String :=
  let value (y : Option Z) := (y.map fun y => toString (extract y)).getD "-"
  "|".intercalate [
    "/".intercalate (z.path.map label), preorder z.focus, preorder z.root,
    value (up z), String.join (nameList.map fun n => value (goDown n.2 z))]

abbrev Run := ExceptT Nat (StateM (List Nat))

/-- Notes each value that it gets, and fails at `bad`. -/
def failAt (bad value : Nat) : Run Nat := do
  modify (· ++ [value])
  if value = bad then throw value else pure value

def failsAt (z : Z) (bad : Nat) : String :=
  let (result, seen) := ((z.traverse (failAt bad)).run).run []
  obj [
    ("error", match result with | .error e => toString e | .ok _ => "null"),
    ("taken", arr (seen.map toString))]

def count (_ : Nat) : StateM Nat Nat := modifyGet fun k => (k, k + 1)

def byName (f : Piece → String) : String := obj (nameList.map fun n => (n.1, f n.2))
def orElse (refusal : String) (y : Option Z) : String := (y.map (zipper toString)).getD refusal
def moved (refusal : String) (y : Option Z) : String := (y.map positions).getD refusal

def again (z : Z) : String :=
  let after (m n : Piece) : Option String := (renameFrom (nameOf z) m z).map fun y =>
    match renameFrom (nameOf z) n y with
    | none => taken n (siblings y)
    | some x => if some x = renameFrom (nameOf z) n z then "null" else str "other"
  obj (nameList.filterMap fun m =>
    (nameList.mapM fun n => after m.2 n.2).map fun answers => (m.1, arr answers))

def place (z : Z) : String :=
  let order := (z.traverse (B := Nat) collect).items
  let rename (n : Piece) :=
    orElse (if z.crumbs.isEmpty then failure "NoParent" else taken n (siblings z))
      (renameFrom (nameOf z) n z)
  obj [
    ("at", positions z),
    ("path", arr (z.path.map (str ∘ label))),
    ("extract", toString (extract z)),
    ("up", moved (failure "NoParent") (up z)),
    ("down", byName fun n => moved (failure "MissingEntry") (goDown n z)),
    ("insert", byName fun n => orElse (taken n z.focus.children) (put n given z)),
    ("rename", byName rename),
    ("again", again z),
    ("remove", orElse (failure "NoParent") (remove z)),
    ("replace", zipper toString (replace given z)),
    ("edit", zipper toString (edit (· + 5) z)),
    ("extend", zipper str (extend view z)),
    ("map", zipper toString (Zipper.map (· + 5) z)),
    ("counted", zipper toString ((z.traverse count).run 0).1),
    ("order", arr (order.map toString)),
    ("fails", arr (order.map (failsAt z)))]

def case (t : T) : String :=
  if t.KeyWF pieceKey then
    obj [("tree", tree toString t), ("wf", "true"), ("refused", (refused t).getD "null"),
      ("places", arr ((places t).map place))]
  else
    obj [("tree", tree toString t), ("wf", "false"), ("refused", (refused t).getD "null"),
      ("places", "[]")]

def described : Piece → String
  | .fixed text => obj [("fixed", str text.1)]
  | .parameter name codec => obj [("name", str name), ("codec", toString codec)]

end Hodos.CompareRoutes

open Hodos Hodos.CompareRoutes in
def main (args : List String) : IO Unit := do
  let size := (args.head?.bind String.toNat?).getD 4
  let trees := treesUpTo size
  let good := trees.filter fun t => t.KeyWF Examples.pieceKey
  IO.println <| "{" ++ commas [
    "\"size\":" ++ toString size,
    "\"names\":" ++ byName described,
    "\"trees\":" ++ toString trees.length,
    "\"wellFormedTrees\":" ++ toString good.length,
    "\"wellFormedPlaces\":" ++ toString (good.flatMap places).length,
    "\"given\":" ++ tree toString given] ++ ",\"cases\":["
  let rec go : List T → IO Unit
    | [] => pure ()
    | [t] => IO.println (case t)
    | t :: ts => do IO.println (case t ++ ","); go ts
  go trees
  IO.println "]}"

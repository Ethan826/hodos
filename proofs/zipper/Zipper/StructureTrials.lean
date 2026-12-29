import Zipper.StructureStatements
import Zipper.CodeTrials

/-!
S27 and S28, tried on small trees before any proof: every series of operations up to
a length, so with pending edits at several depths. A search within bounds.
-/

namespace Hodos.Structure.Trials
open Hodos.Trials Hodos.Enumerate CodeZipper

abbrev CT := CodeTree Nat String Nat
abbrev CZ := CodeZipper Nat String Nat

mutual
/-- A tree of the code, as `makeTree` makes it from below. -/
def build : T → Option CT
  | .node a ks => (buildKids ks).bind (makeTree keyOf a)
def buildKids : List (String × T) → Option (List (String × CT))
  | [] => some []
  | (n, t) :: ks => (build t).bind fun s => (buildKids ks).map ((n, s) :: ·)
end

/-- The index is right on every key that a name here has, and it has no other key. -/
def indexGood (index : Index Nat) (ks : List Nat) : Bool :=
  (List.range 4).all fun k => (List.range (ks.length + 2)).all fun i =>
    (index.get k == some i) == (ks[i]? == some k)

mutual
def treeGood : CT → Bool
  | .node _ es index n => indexGood index (keys keyOf es) &&
    n == 1 + (es.map fun p => p.2.size).sum && kidsGood es
def kidsGood : List (String × CT) → Bool
  | [] => true
  | (_, t) :: es => treeGood t && kidsGood es
end

def zipperGood : CZ → Bool
  | .atTop t => treeGood t
  | .under t above position name => zipperGood above && treeGood t &&
    decide (position < above.focusOf.entries.length) &&
    (keys keyOf above.focusOf.entries).zipIdx.all fun p => p.1 != keyOf name || p.2 == position

/-- `===` that is true for all equal values, for none, and for some. -/
def always : Identity Nat String Nat := ⟨fun s t => s == t, fun m n => m == n⟩
def never : Identity Nat String Nat := ⟨fun _ _ => false, fun _ _ => false⟩
def sometimes : Identity Nat String Nat := ⟨fun s t => s == t && s.value == 0, fun m n => m == n⟩
def tests : List (Identity Nat String Nat) := [always, never, sometimes]

def agrees (result : Option CZ) (expected : Option Z) : Bool :=
  result.all zipperGood && result.map meaning == expected

def added : CT := makeChecked keyOf 7 [("q", makeChecked keyOf 8 [])]

/-- All of S27 at one zipper. -/
def good27 (z : CZ) : Bool :=
  let m := z.meaning
  zipperGood z && keyGood m.root &&
  askedNames.all (fun n => agrees (down keyOf same n z) (Zipper.down n m) &&
    agrees (insert keyOf n added z) (insertFree keyOf n added.meaning m) &&
    agrees (rename keyOf n z) (renameFree keyOf n m) &&
    askedNames.all fun k => agrees (follow keyOf same [n, k] z) (Zipper.follow [n, k] m)) &&
  (List.range 4).all (fun i => agrees (enter i z) (Zipper.downAt i m) &&
    agrees z.children[i]? (Zipper.downAt i m)) &&
  agrees (some (edit (· + 1) z)) (some (Zipper.edit (· + 1) m)) &&
  agrees (some (replace added z)) (some (Zipper.replace added.meaning m)) &&
  agrees (remove keyOf z) (Zipper.remove m) &&
  tests.all (fun test => agrees (up keyOf test z) (Zipper.up m)) &&
  [z.depth, z.depth + 3].all fun steps =>
    [fun _ => always, fun _ => never, fun i => if i % 2 = 0 then never else always].all fun tests =>
      agrees (some (top keyOf tests steps z)) (some m.top) &&
      (root keyOf tests steps z).meaning == m.root && segments steps z == m.path

/-- One operation more, in every way. -/
def next (z : CZ) : List CZ :=
  z.children ++ tests.filterMap (up keyOf · z) ++
  ["a", "p", "q"].filterMap (rename keyOf · z) ++
  ["b", "q"].filterMap (insert keyOf · added z) ++
  [edit (· + 1) z, replace added z] ++ (remove keyOf z).toList

def after : Nat → List CZ → List CZ
  | 0, zs => zs
  | k + 1, zs => zs ++ after k (zs.flatMap next)

/-- Trees with up to three entries, some with two names of one key. -/
def starts : List CT := ((treesUpTo 3).flatMap fun t => [t, respell 0 t, respell 1 t]).filterMap build

/-- One tree with three levels, for longer series. -/
def deep : CT := (build (.node 0 [("a", .node 0 [("a", .node 0 []), ("p", .node 1 [])]),
  ("b", .node 1 [])])).getD added

/-- Each of the two folders above holds another entry than what goes back there. -/
def pendingTwice : CZ → Bool
  | .under t (.under s above position name) lower last =>
    entryAt lower s != some (last, t) && entryAt position above.focusOf != some (name, s)
  | _ => false

/-- `makeTree` refuses exactly the trees whose keys are not apart. -/
def startGood (t : T) : Bool := (build t).isSome == keyGood t &&
  (build t).all fun c => treeGood c && c.meaning == t && c.size == t.size

/-! S28 -/

def keysApart (es : List (String × CT)) : Bool := decide (keys keyOf es).Nodup

def good28 (t : CT) : Bool :=
  let right := fun t : CT => indexGood t.positions (keys keyOf t.entries)
  let leaf := makeChecked keyOf 5 []
  right t && (List.range 4).all (fun i => right (dropEntry keyOf i t) &&
    askedNames.all fun n =>
      right (setEntry keyOf i (n, leaf) t) == keysApart (setEntry keyOf i (n, leaf) t).entries) &&
  askedNames.all (fun n => right (addEntry keyOf (n, leaf) t) == keysApart (t.entries ++ [(n, leaf)]))
  && starts.all fun s => right (refill t 1 s.entries) == (keys keyOf s.entries == keys keyOf t.entries)

/-- `rebuild` finds the names of each entry, and gives a good tree with the same names. -/
def rebuildGood (t : CT) : Bool :=
  let size := t.meaning.size
  let grants := rebuildWith size
    (fun old _ es => es.map Prod.fst == old.entries.map Prod.fst && es.all Prod.snd)
    (fun _ i => i) (.atTop t)
  let new := rebuildWith size refill (fun _ i => i) (.atTop t)
  grants && treeGood new && new.meaning.shape == t.meaning.shape

#guard ((treesUpTo 4).flatMap fun t => [t, respell 0 t, respell 1 t]).all startGood
#guard starts.length > 100
#guard (after 2 (starts.map .atTop)).all good27
#guard (after 4 [.atTop deep]).length > 2500
#guard ((after 4 [.atTop deep]).filter pendingTwice).length > 20
#guard (after 4 [.atTop deep]).all good27
#guard starts.all good28
#guard ((treesUpTo 4).filterMap build).all rebuildGood
#guard rebuildGood deep

end Hodos.Structure.Trials

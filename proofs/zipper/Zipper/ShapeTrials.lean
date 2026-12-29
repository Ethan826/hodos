import Zipper.ShapeStatements
import Zipper.TraversalTrials

/-! S19, tried on every small tree before any proof. A search within bounds. -/

namespace Hodos.Trials
open Zipper Enumerate

/-- With a log, and with a failure at each entry in turn. -/
def t19 (z : Z) : Bool :=
  let m := marked z
  let info := fun y : Zipper String Nat => (y.root.shape, y.path)
  let same := fun bad : P =>
    let one := (info <$> m.traverse (visit bad)).run.run []
    let two := ((fun _ => (z.root.shape, z.path)) <$> m.traverse (visit bad)).run.run []
    one.2 == two.2 && one.1.toOption == two.1.toOption
  let sound := ((info <$> m.traverse (visit [9])).run.run []).1.toOption ==
    some (z.root.shape, z.path)
  let tree := (Tree.shape <$> m.root.traverse (visit [9])).run.run []
  sound && ([9] :: allPositions m).all same && tree.1.toOption == some z.root.shape

#guard larger.all t19

end Hodos.Trials

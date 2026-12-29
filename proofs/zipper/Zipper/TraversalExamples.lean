import Zipper.TraversalOrder
import Zipper.Examples

/-!
Witnesses for S14 to S18, and controls: a traversal, an applicative, or a map
that breaks one condition breaks the statement. The kernel checks each by `decide`.
-/

namespace Hodos.Examples
open Zipper

universe u v w

deriving instance DecidableEq for Except

/-- `atLib` with a value of its own in each entry, so 0 to 8 in the order of the tree. -/
def numbered : Z := ⟨.node 3 [(.docs, leaf 4), (.test, leaf 5)],
  [⟨.lib, 1, [(.docs, leaf 2)], [(.test, leaf 6)]⟩,
   ⟨.src, 0, [], [(.docs, leaf 7), (.test, leaf 8)]⟩]⟩

theorem witness_numbered : numbered.WF ∧ numbered.path = [.src, .lib] := by decide

/-- S16 on a focus in the middle: the order is that of the tree. -/
theorem witness_s16 : (numbered.traverse (B := Nat) collect).items = [0, 1, 2, 3, 4, 5, 6, 7, 8] ∧
    valuesAt numbered.root [[], [0], [0, 0], [0, 1], [0, 1, 0], [0, 1, 1], [0, 2], [1], [2]] =
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map some := by decide
/-- An applicative with a success and a failure. Both 4 and 7 fail, and 4 comes first. -/
def odd (a : Nat) : Except Nat Nat := if a = 4 ∨ a = 7 then .error a else .ok (a + 1)
theorem witness_s14_s15 : numbered.traverse odd = .error 4 ∧ numbered.root.traverse odd = .error 4 ∧
    atDocs.top.traverse (fun a => (.ok (a + 1) : Except Nat Nat)) =
      .ok (atDocs.top.map (· + 1)) := by decide
/-- `Collect` is lawful, and two of its values do not commute, so S14 is not about
commutative applicatives only. -/
theorem witness_not_commutative : LawfulApplicative (Collect.{0, 0} Nat) ∧
    ((fun a b => (a, b)) <$> (⟨[1]⟩ : Collect Nat Nat) <*> (⟨[2]⟩ : Collect Nat Nat)) ≠
      ((fun b a => (a, b)) <$> (⟨[2]⟩ : Collect Nat Nat) <*> (⟨[1]⟩ : Collect Nat Nat)) :=
  ⟨inferInstance, by decide⟩
/-- `Except` to `Option` forgets the error, and is a morphism that is not the identity. -/
def forget : Morphism (Except Nat) Option where
  app x := x.toOption
  app_pure _ := rfl
  app_seq g a := by cases g <;> cases a <;> rfl
theorem witness_s14_natural : forget.app (numbered.traverse odd) = none ∧
    forget.app (atDocs.traverse fun a => (.ok a : Except Nat Nat)) = some atDocs := by decide
theorem witness_s18 : (edit (· + 5) atLib).root ≠ atLib.root ∧ (edit (· + 5) atLib).WF ∧
    extract (edit (· + 5) atLib) = 7 := by decide

/-! Control: a traversal that starts at the focus, and then goes up. -/

def crumbFromFocus {N A B : Type} {F : Type → Type} [Applicative F] (f : A → F B)
    (c : Crumb N A) : F (Crumb N B) :=
  (fun a b r => ⟨c.name, a, b, r⟩) <$> f c.value <*> traverseKids f c.before <*>
    traverseKids f c.after
def crumbsFromFocus {N A B : Type} {F : Type → Type} [Applicative F] (f : A → F B) :
    List (Crumb N A) → F (List (Crumb N B))
  | [] => pure []
  | c :: cs => (fun c cs => c :: cs) <$> crumbFromFocus f c <*> crumbsFromFocus f cs
def fromFocus {N A B : Type} {F : Type → Type} [Applicative F] (f : A → F B)
    (z : Hodos.Zipper N A) : F (Hodos.Zipper N B) :=
  (fun t cs => ⟨t, cs⟩) <$> z.focus.traverse f <*> crumbsFromFocus f z.crumbs

/-- It gives the right zipper, so only S15 and S16 tell it apart. -/
theorem fromFocus_identity : (fromFocus (F := Id) (fun a => pure a) numbered).run = numbered := by
  decide
theorem s15_not_fromFocus : (root <$> fromFocus (B := Nat) collect numbered) ≠
    numbered.root.traverse collect := by decide
/-- The first failure is another one: 4 here, and 1 from the root. -/
theorem s15_not_fromFocus_error :
    let f : Nat → Except Nat Nat := fun a => if a = 1 ∨ a = 4 then .error a else .ok a
    fromFocus f numbered = .error 4 ∧ numbered.root.traverse f = .error 1 := by decide
theorem s16_not_fromFocus :
    (fromFocus (B := Nat) collect numbered).items = [3, 4, 5, 1, 2, 6, 0, 7, 8] := by decide
/-- No list of positions in the order of the tree fits what it collects. -/
theorem s16_fails_fromFocus : ¬ ∃ ps, InOrder numbered.root ps ∧
    (fromFocus (B := Nat) collect numbered).items.map some = valuesAt numbered.root ps := by
  rintro ⟨ps, h, e⟩
  cases ps with
  | nil => exact absurd ((h.2 []).2 rfl) List.not_mem_nil
  | cons p ps => exact s16_first p ps h e
where
  s16_first (p : List Nat) (ps : List (List Nat)) (h : InOrder numbered.root (p :: ps))
      (e : (fromFocus (B := Nat) collect numbered).items.map some =
        valuesAt numbered.root (p :: ps)) : False := by
    have hp : p = [] := by
      cases List.mem_cons.1 ((h.2 []).2 rfl) with
      | inl h' => exact h'.symm
      | inr h' => exact absurd ((List.pairwise_cons.1 h.1).1 [] h') (List.not_lt_nil _)
    subst hp
    have := congrArg List.head? e
    revert this
    simp [s16_not_fromFocus, valuesAt, followAt]
    decide

/-! Control: a traversal of one entry that takes the effect twice breaks composition. -/

def twice {F : Type → Type} [Applicative F] (f : Nat → F Nat) (t : T) : F T :=
  (fun _ b => .node b []) <$> f t.value <*> f t.value
def note (a : Nat) : StateM (List Nat) Nat := fun s => (s.length, s ++ [a])
/-- The first run of `note` ends in the outer applicative, and its answer is lost. -/
theorem s14_composition_excludes_twice :
    let failFirst : Nat → Option Nat := fun a => if a = 0 then none else some a
    ((twice (F := Comp (StateM (List Nat)) Option)
        (fun a => Comp.mk (failFirst <$> note a)) (leaf 9)).run.run []).1 ≠
      ((twice failFirst <$> twice note (leaf 9)).run []).1 := by decide
theorem twice_identity : (twice (F := Id) (fun a => pure a) (leaf 9)).run = leaf 9 := by decide
theorem s16_excludes_twice : (twice (F := Collect Nat) collect (leaf 9)).items = [9, 9] := by
  decide

/-! Controls: a map that is no morphism, and an applicative that is not lawful. -/

/-- It keeps `pure`, and turns the order around, so it does not keep `<*>`. -/
def turn {X : Type} (c : Collect Nat X) : Collect Nat X := ⟨c.items.reverse⟩
theorem s14_needs_morphism : turn (pure 1 : Collect Nat Nat) = pure 1 ∧
    turn (numbered.traverse (B := Nat) collect) ≠
      numbered.traverse fun a => turn (collect a) := by decide

/-- Counts 1 for each `<$>` and 2 for each `<*>`, so `pure g <*> x` is not `g <$> x`. -/
structure Count (X : Type) where
  value : X
  steps : Nat
deriving DecidableEq
instance : Applicative Count where
  map g c := ⟨g c.value, c.steps + 1⟩
  pure a := ⟨a, 0⟩
  seq g c := ⟨g.value (c ()).value, g.steps + (c ()).steps + 2⟩
theorem count_not_lawful : ¬ LawfulApplicative Count := by
  intro h
  have := h.pure_seq (fun a : Nat => a) (⟨0, 0⟩ : Count Nat)
  revert this; decide
theorem s15_needs_lawful : (root <$> numbered.traverse fun a => (pure a : Count Nat)) ≠
    numbered.root.traverse fun a => (pure a : Count Nat) := by decide
theorem s17_needs_lawful : (numbered.traverse fun a => (pure (a + 1) : Count Nat)) ≠
    pure (numbered.map (· + 1)) := by decide
theorem s14_composition_needs_lawful :
    (numbered.traverse fun a => Comp.mk (F := Count) (G := Option) (some <$> pure a)).run ≠
      Zipper.traverse some <$> numbered.traverse (F := Count) fun a => pure a := by decide

theorem s18_needs_wf : ¬ (edit (· + 5) twin).WF := by decide

end Hodos.Examples

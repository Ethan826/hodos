import Zipper.ListCodeUnfold

/-! S26: `rebuild`, with the zippers at the stops. -/

namespace Hodos.ListCode
open Zipper

universe u v w x
variable {N : Type u} {A : Type v} {C : Type w} {D : Type x}

/-! ## The stops and the new trees, by recursion -/

mutual
/-- `t` stands under the crumbs `cs` and has the number `o`. -/
def buildTree (value : Stop N A → C) (cs : List (Crumb N A)) (o : Nat) : Tree N A → Tree N C
  | .node a ks => .node (value ⟨⟨.node a ks, cs⟩, o⟩) (buildKids value cs a (o + 1) [] ks)
/-- `ks` stand after `pre`, and the first of them has the number `o`. -/
def buildKids (value : Stop N A → C) (cs : List (Crumb N A)) (a : A) (o : Nat)
    (pre : List (N × Tree N A)) : List (N × Tree N A) → List (N × Tree N C)
  | [] => []
  | (n, t) :: ks => (n, buildTree value (⟨n, a, pre, ks⟩ :: cs) o t)
      :: buildKids value cs a (o + t.size) (pre ++ [(n, t)]) ks
end

def belowFrom (cs : List (Crumb N A)) (a : A) (o : Nat) (pre : List (N × Tree N A)) :
    List (N × Tree N A) → List (NamedStop N A)
  | [] => []
  | (n, t) :: ks =>
    ⟨⟨⟨t, ⟨n, a, pre, ks⟩ :: cs⟩, o⟩, n⟩ :: belowFrom cs a (o + t.size) (pre ++ [(n, t)]) ks

def Stop.below (s : Stop N A) : List (NamedStop N A) :=
  belowFrom s.zipper.crumbs s.zipper.focus.value (s.order + 1) [] s.zipper.focus.children

def NamedStop.built (value : Stop N A → C) (s : NamedStop N A) : N × Tree N C :=
  (s.name, buildTree value s.zipper.crumbs s.order s.zipper.focus)

theorem buildKids_below (value : Stop N A → C) (cs : List (Crumb N A)) (a : A) (o : Nat)
    (pre ks : List (N × Tree N A)) :
    buildKids value cs a o pre ks = (belowFrom cs a o pre ks).map (NamedStop.built value) := by
  induction ks generalizing o pre with
  | nil => simp only [buildKids, belowFrom, List.map_nil]
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    simp only [buildKids, belowFrom, List.map_cons, ih, NamedStop.built]

/-- A new tree from its stop and those just below. -/
theorem buildTree_stop (value : Stop N A → C) (s : Stop N A) :
    buildTree value s.zipper.crumbs s.order s.zipper.focus =
      .node (value s) (s.below.map (NamedStop.built value)) := by
  obtain ⟨⟨⟨a, ks⟩, cs⟩, o⟩ := s
  simp only [buildTree, buildKids_below]; rfl

theorem length_belowFrom (cs : List (Crumb N A)) (a : A) (o : Nat) (pre ks : List (N × Tree N A)) :
    (belowFrom cs a o pre ks).length = ks.length := by
  induction ks generalizing o pre with
  | nil => rfl
  | cons p ks ih => simp only [belowFrom, List.length_cons, ih]

theorem length_below (s : Stop N A) : s.below.length = s.zipper.focus.children.length :=
  length_belowFrom ..

/-! ## Sizes -/

/-- The number of entries in and below the stops of a level. -/
def total (level : List (NamedStop N A)) : Nat := (level.map fun s => s.zipper.focus.size).sum

theorem total_belowFrom (cs : List (Crumb N A)) (a : A) (o : Nat) (pre ks : List (N × Tree N A)) :
    total (belowFrom cs a o pre ks) = sizeKids ks := by
  induction ks generalizing o pre with
  | nil => rfl
  | cons p ks ih =>
    have := ih (o + p.2.size) (pre ++ [p])
    simp only [total] at this
    simp only [total, belowFrom, List.map_cons, List.sum_cons, this, sizeKids]

theorem size_eq (t : Tree N A) : t.size = 1 + sizeKids t.children := by cases t; rfl

theorem total_below (s : Stop N A) : s.zipper.focus.size = 1 + total s.below := by
  rw [Stop.below, total_belowFrom, size_eq]

theorem total_append (xs ys : List (NamedStop N A)) : total (xs ++ ys) = total xs + total ys := by
  simp only [total, List.map_append, List.sum_append]

/-- Each level has fewer entries in and below it than the one above it. -/
theorem total_next (level : List (NamedStop N A)) :
    total level = level.length + total (level.flatMap fun s => s.toStop.below) := by
  induction level with
  | nil => rfl
  | cons s level ih =>
    have h : total (s :: level) = s.zipper.focus.size + total level := rfl
    rw [h, ih, total_below, List.flatMap_cons, total_append, List.length_cons]
    omega

theorem size_le_total {level : List (NamedStop N A)} {s : NamedStop N A} (h : s ∈ level) :
    s.zipper.focus.size ≤ total level := by
  induction level with
  | nil => cases h
  | cons s' level ih =>
    have e : total (s' :: level) = s'.zipper.focus.size + total level := rfl
    rcases List.mem_cons.1 h with rfl | h
    · omega
    · have := ih h; omega

theorem length_le_sizeKids (ks : List (N × Tree N A)) : ks.length ≤ sizeKids ks := by
  induction ks with
  | nil => exact Nat.le_refl 0
  | cons p ks ih =>
    have := size_pos p.2
    simp only [List.length_cons, sizeKids]; omega

/-! ## Each `unfold` gives what the recursion gives -/

theorem gives_stopAt (s : Stop N A) (a : A) (pre ks : List (N × Tree N A)) (o : Nat)
    (h : s.zipper.focus = .node a (pre ++ ks)) :
    Gives (stopAt s) ⟨pre.length, o⟩ (belowFrom s.zipper.crumbs a o pre ks) := by
  induction ks generalizing pre o with
  | nil =>
    refine .stop ?_
    simp [stopAt, h, Tree.children]
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    have next := ih (pre ++ [(n, t)]) (o + t.size) (by rw [h, List.append_assoc]; rfl)
    rw [List.length_append] at next
    refine .more ?_ next
    simp [stopAt, h, Tree.children, within, Tree.value]

theorem stopsBelow_eq {k : Nat} (s : Stop N A) (h : s.zipper.focus.size ≤ 2 ^ k) :
    stopsBelow k s = s.below := by
  have len := length_le_sizeKids s.zipper.focus.children
  rw [size_eq] at h
  rw [stopsBelow]
  split
  · refine unfold_gives (gives_stopAt s _ [] _ _ ?_) ?_
    · cases s.zipper.focus; rfl
    · exact Nat.le_trans (Nat.le_of_eq (length_below s)) (by omega)
  · next none =>
    exact (List.eq_nil_of_length_eq_zero (by rw [length_below]; omega)).symm

/-- Each entry takes its own part of the entries below, which starts where the last one ended. -/
theorem gives_rebuildAt (value : Stop N A → C) (done level : List (NamedStop N A))
    (taken : List (N × Tree N C)) :
    Gives (rebuildAt value
        (taken ++ (level.flatMap fun s => s.toStop.below).map (NamedStop.built value))
        (done ++ level)) ⟨done.length, taken.length⟩ (level.map (NamedStop.built value)) := by
  induction level generalizing done taken with
  | nil => exact .stop (by simp [rebuildAt])
  | cons s level ih =>
    have next := ih (done ++ [s]) (taken ++ s.toStop.below.map (NamedStop.built value))
    have len : (s.toStop.below.map (NamedStop.built value)).length =
        s.zipper.focus.children.length := by rw [List.length_map, length_below]
    rw [List.length_append, List.length_append, len, List.append_assoc, List.append_assoc,
      ← List.map_append, List.length_singleton] at next
    refine .more ?_ next
    simp only [rebuildAt, List.flatMap_cons, Nat.le_refl, List.getElem?_append_right, Nat.sub_self,
      List.getElem?_cons_zero, Option.map_some, List.map_append, slice]
    rw [List.take_length_add_append, List.drop_left, ← len, List.take_left,
      NamedStop.built, buildTree_stop]

theorem rebuildLevel_eq {k : Nat} (value : Stop N A → C) (level : List (NamedStop N A))
    (h : total level ≤ 2 ^ k) : rebuildLevel k value
      ((level.flatMap fun s => s.toStop.below).map (NamedStop.built value)) level =
        level.map (NamedStop.built value) := by
  have := total_next level
  exact unfold_gives (gives_rebuildAt value [] level []) (by rw [List.length_map]; omega)

theorem nextLevel_eq {k : Nat} (s : NamedStop N A) (level : List (NamedStop N A))
    (h : total (s :: level) ≤ 2 ^ k) : nextLevel k (s :: level) =
      some (s :: level, (s :: level).flatMap fun s => s.toStop.below) := by
  have e : (s :: level).flatMap (fun s => stopsBelow k s.toStop) =
      (s :: level).flatMap fun s => s.toStop.below := by
    simp only [List.flatMap]
    congr 1
    exact List.map_congr_left fun s hs =>
      stopsBelow_eq _ (Nat.le_trans (size_le_total hs) h)
  rw [nextLevel, ite_eq_left (by simp), e]

/-- All levels, from the lowest one up. -/
theorem rebuildLevels_eq {k : Nat} (value : Stop N A → C) (n : Nat) (level : List (NamedStop N A))
    (h : total level ≤ n) (hn : n ≤ 2 ^ k) :
    (loop (nextLevel k) n level).items.foldr (fun level below => rebuildLevel k value below level)
      [] = level.map (NamedStop.built value) := by
  have next := total_next level
  induction n generalizing level with
  | zero =>
    have : level = [] := List.eq_nil_of_length_eq_zero (by omega)
    subst this; rfl
  | succ n ih =>
    cases level with
    | nil => rfl
    | cons s level =>
      rw [List.length_cons] at next
      simp only [loop, nextLevel_eq s level (Nat.le_trans h hn), List.foldr_cons]
      rw [ih _ (by omega) (by omega) (total_next _)]
      exact rebuildLevel_eq value _ (by omega)

/-! ## The way up and down -/

theorem size_plug (c : Crumb N A) (t : Tree N A) : t.size < (plug c t).size := by
  have : ∀ before : List (N × Tree N A),
      t.size ≤ sizeKids (before ++ (c.name, t) :: c.after) := by
    intro before
    induction before with
    | nil => simp only [List.nil_append, sizeKids]; omega
    | cons p before ih => simp only [List.cons_append, sizeKids]; omega
  have := this c.before
  simp only [plug, Tree.size]; omega

/-- The focus is not deeper than the tree has entries. -/
theorem depth_lt (z : Zipper N A) : z.crumbs.length < z.root.size := by
  obtain ⟨t, cs⟩ := z
  have : t.size + cs.length ≤ (Hodos.rebuild t cs).size := by
    induction cs generalizing t with
    | nil => exact Nat.le_refl _
    | cons c cs ih =>
      have := ih (plug c t)
      have := size_plug c t
      simp only [Hodos.rebuild, List.length_cons]; omega
  have := size_pos t
  simp only [root]; omega

theorem top_eq {k : Nat} (z : Zipper N A) (h : z.crumbs.length ≤ 2 ^ k) : top k z = z.top := by
  have : ∃ passed, Gives (fun y : Zipper N A => (up y).map fun above => (above, above)) z passed ∧
      passed.length = z.crumbs.length ∧ passed.getLast?.getD z = z.top := by
    clear h
    obtain ⟨t, cs⟩ := z
    induction cs generalizing t with
    | nil => exact ⟨[], .stop rfl, rfl, rfl⟩
    | cons c cs ih =>
      obtain ⟨passed, h1, h2, h3⟩ := ih (plug c t)
      refine ⟨⟨plug c t, cs⟩ :: passed, .more rfl h1, congrArg (· + 1) h2, ?_⟩
      rw [List.getLast?_cons]
      exact h3
  obtain ⟨passed, h1, h2, h3⟩ := this
  rw [top, unfold_gives h1 (by omega), h3]

theorem placesOf_eq {k : Nat} (z : Zipper N A) (h : z.crumbs.length ≤ 2 ^ k) :
    placesOf k z = z.crumbs.map fun c => c.before.length := by
  refine unfold_gives ?_ (by rw [List.length_map]; exact h)
  clear h
  induction z.crumbs with
  | nil => exact .stop rfl
  | cons c cs ih => exact .more rfl ih

/-- The indexes on the way to the focus, the nearest first. -/
def way (z : Zipper N A) : List Nat := z.crumbs.map fun c => c.before.length

/-- The way of the code is that of `Code.lean`. -/
theorem enterAgain_way (z : Zipper N A) (y : Zipper N C) :
    (way z).foldr enterAgain y = z.indexes.foldl Zipper.enterAgain y := by
  rw [Zipper.indexes, List.foldl_reverse]; rfl

/-- What `rebuild` does, without any `unfold`. -/
theorem rebuild_eq {k : Nat} (value : Stop N A → C) (z : Zipper N A) (h : z.root.size ≤ 2 ^ k) :
    rebuild k value z = (way z).foldr enterAgain ⟨buildTree value [] 0 z.root, []⟩ := by
  have depth := depth_lt z
  have size : z.root.size = _ := total_below (⟨z.top, 0⟩ : Stop N A)
  have tree := buildTree_stop value (⟨z.top, 0⟩ : Stop N A)
  have e := rebuildLevels_eq value (2 ^ k) (Stop.below ⟨z.top, 0⟩) (by omega) (Nat.le_refl _)
  rw [rebuild, firstStop, top_eq z (by omega), placesOf_eq z (by omega), levelsBelow,
    stopsBelow_eq _ h, unfold, doubled_eq]
  simp only [e, ← tree]
  rfl

/-! ## `extend` and `map` -/

mutual
theorem buildTree_extend (f : Zipper N A → C) (cs : List (Crumb N A)) (o : Nat) : (t : Tree N A) →
    buildTree (fun s => f s.zipper) cs o t = extendTree f cs t
  | .node a ks => by simp only [buildTree, extendTree, buildKids_extend f cs a _ [] ks]
theorem buildKids_extend (f : Zipper N A → C) (cs : List (Crumb N A)) (a : A) (o : Nat)
    (pre : List (N × Tree N A)) : (ks : List (N × Tree N A)) →
      buildKids (fun s => f s.zipper) cs a o pre ks = extendKids f cs a pre ks []
  | [] => by simp only [buildKids, extendKids]
  | (n, t) :: ks => by
    simp only [buildKids, extendKids, List.append_nil, buildTree_extend f _ o t,
      buildKids_extend f cs a _ (pre ++ [(n, t)]) ks]
end

theorem indexes_extend (f : Zipper N A → C) (z : Zipper N A) :
    (Zipper.extend f z).indexes = z.indexes := by
  obtain ⟨t, cs⟩ := z
  simp only [indexes, Zipper.extend]
  congr 1
  induction cs generalizing t with
  | nil => rfl
  | cons c cs ih => simp only [extendCrumbs, List.map_cons, ih, length_extendKids]

theorem extend_eq {k : Nat} (f : Zipper N A → C) (z : Zipper N A) (h : z.root.size ≤ 2 ^ k) :
    extend k f z = Zipper.extend f z := by
  have back := enterAgain_indexes (Zipper.extend f z)
  rw [extend, rebuild_eq _ z h, buildTree_extend, enterAgain_way, ← indexes_extend f z,
    ← root_extend]
  exact back

theorem s26_model : S26_model.{u, v, w} := fun _ _ _ z _ h =>
  ⟨fun f => extend_eq f z h, fun f => by rw [map, extend_eq _ z h, map_eq_extend]; rfl⟩

/-! ## No lookup misses -/

theorem rebuildLevelStrict_eq {k : Nat} (valueAt : Stop N A → Option C) (value : Stop N A → C)
    (below : List (N × Tree N C)) (level : List (NamedStop N A))
    (has : ∀ s ∈ level, valueAt s.toStop = some (value s.toStop))
    (enough : (level.map fun s => s.zipper.focus.children.length).sum ≤ below.length) :
    rebuildLevelStrict k valueAt below level = some (rebuildLevel k value below level) := by
  refine unfoldM_pure _ (rebuildAt value below level) (fun cursor => cursor.start +
    ((level.drop cursor.position).map fun s => s.zipper.focus.children.length).sum ≤ below.length)
    ?_ ?_ k ⟨0, 0⟩ (by simpa using enough)
  · intro cursor good
    simp only [rebuildAtStrict, rebuildAt]
    cases h : level[cursor.position]? with
    | none => rfl
    | some s =>
      obtain ⟨lt, e⟩ := List.getElem?_eq_some_iff.1 h
      rw [List.drop_eq_getElem_cons lt, e, List.map_cons, List.sum_cons] at good
      simp only [has s (List.mem_of_getElem? h), Option.bind_some, sliceStrict]
      rw [ite_eq_left (by omega)]; rfl
  · intro cursor item after good made
    simp only [rebuildAt, Option.map_eq_some_iff] at made
    obtain ⟨s, h, made⟩ := made
    obtain ⟨lt, e⟩ := List.getElem?_eq_some_iff.1 h
    rw [List.drop_eq_getElem_cons lt, e, List.map_cons, List.sum_cons] at good
    cases made
    simp only []; omega

/-- The numbers of the entries in and below a stop end before `bound`. -/
def Within (bound : Nat) (s : Stop N A) : Prop := s.order + s.zipper.focus.size ≤ bound

theorem within_belowFrom {bound : Nat} (cs : List (Crumb N A)) (a : A) (o : Nat)
    (pre ks : List (N × Tree N A)) (h : o + sizeKids ks ≤ bound) :
    ∀ s ∈ belowFrom cs a o pre ks, Within bound s.toStop := by
  induction ks generalizing o pre with
  | nil => intro s hs; cases hs
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    simp only [sizeKids] at h
    intro s hs
    rcases List.mem_cons.1 hs with rfl | hs
    · simp only [Within]; omega
    · exact ih _ _ (by omega) s hs

theorem within_below {bound : Nat} {s : Stop N A} (h : Within bound s) :
    ∀ s' ∈ s.below, Within bound s'.toStop := by
  rw [Within, size_eq] at h
  exact within_belowFrom _ _ _ _ _ (by omega)

theorem length_next (level : List (NamedStop N A)) :
    (level.flatMap fun s => s.toStop.below).length =
      (level.map fun s => s.zipper.focus.children.length).sum := by
  simp only [List.length_flatMap, length_below]

theorem rebuildLevelsStrict_eq {k bound : Nat} (valueAt : Stop N A → Option C)
    (value : Stop N A → C) (has : ∀ s, s.order < bound → valueAt s = some (value s))
    (n : Nat) (level : List (NamedStop N A)) (h : total level ≤ n) (hn : n ≤ 2 ^ k)
    (inside : ∀ s ∈ level, Within bound s.toStop) :
    (loop (nextLevel k) n level).items.foldrM
      (fun level below => rebuildLevelStrict k valueAt below level) [] =
        some (level.map (NamedStop.built value)) := by
  have next := total_next level
  induction n generalizing level with
  | zero =>
    have : level = [] := List.eq_nil_of_length_eq_zero (by omega)
    subst this; rfl
  | succ n ih =>
    cases level with
    | nil => rfl
    | cons s level =>
      rw [List.length_cons] at next
      simp only [loop, nextLevel_eq s level (Nat.le_trans h hn), List.foldrM_cons]
      rw [ih _ (by omega) (by omega) ?_ (total_next _)]
      · refine (rebuildLevelStrict_eq valueAt value _ _ (fun s hs => has _ ?_) ?_).trans ?_
        · have := inside s hs
          have := size_pos s.zipper.focus
          simp only [Within] at *; omega
        · rw [List.length_map, length_next]; exact Nat.le_refl _
        · rw [rebuildLevel_eq value _ (by omega)]
      · intro s' hs'
        obtain ⟨s, hs, hb⟩ := List.mem_flatMap.1 hs'
        exact within_below (inside s hs) s' hb

mutual
theorem shape_buildTree (value : Stop N A → C) (cs : List (Crumb N A)) (o : Nat) :
    (t : Tree N A) → (buildTree value cs o t).map (fun _ => ()) = t.map fun _ => ()
  | .node a ks => by simp only [buildTree, Tree.map, shape_buildKids value cs a _ [] ks]
theorem shape_buildKids (value : Stop N A → C) (cs : List (Crumb N A)) (a : A) (o : Nat)
    (pre : List (N × Tree N A)) : (ks : List (N × Tree N A)) →
      mapKids (fun _ => ()) (buildKids value cs a o pre ks) = mapKids (fun _ => ()) ks
  | [] => by simp only [buildKids, mapKids]
  | (n, t) :: ks => by
    simp only [buildKids, mapKids, shape_buildTree value _ o t,
      shape_buildKids value cs a _ (pre ++ [(n, t)]) ks]
end

theorem mapKids_eq (f : A → C) (ks : List (N × Tree N A)) :
    mapKids f ks = ks.map fun p => (p.1, p.2.map f) := by
  induction ks with
  | nil => simp only [mapKids, List.map_nil]
  | cons p ks ih => simp only [mapKids, ih, List.map_cons]

/-- In a tree of the same shape, the way to the focus is there. -/
theorem enter_way (z : Zipper N A) (t : Tree N C) (h : t.shape = z.root.shape) :
    ∃ y, (way z).foldrM enter ⟨t, []⟩ = some y ∧ (way z).foldr enterAgain ⟨t, []⟩ = y ∧
      y.focus.shape = z.focus.shape := by
  obtain ⟨s, cs⟩ := z
  induction cs generalizing s with
  | nil => exact ⟨_, rfl, rfl, h⟩
  | cons c cs ih =>
    obtain ⟨above, h1, h2, h3⟩ := ih (plug c s) h
    obtain ⟨⟨b, ls⟩, ds⟩ := above
    simp only [Tree.shape, plug, Tree.map, Tree.node.injEq, true_and, mapKids_eq] at h3
    have at_ := congrArg (·[c.before.length]?) h3
    simp only [List.getElem?_map, List.map_append, List.map_cons] at at_
    rw [List.getElem?_append_right (by simp)] at at_
    simp only [List.length_map, Nat.sub_self, List.getElem?_cons_zero,
      Option.map_eq_some_iff] at at_
    obtain ⟨entry, found, same⟩ := at_
    have e : enter c.before.length ⟨.node b ls, ds⟩ =
        some (within ⟨.node b ls, ds⟩ entry c.before.length) := by
      simp only [enter, Tree.children, found, Option.map_some]
    refine ⟨within ⟨.node b ls, ds⟩ entry c.before.length, ?_, ?_, congrArg Prod.snd same⟩
    · have h1 : (cs.map fun c => c.before.length).foldrM enter ⟨t, []⟩ = _ := h1
      simp only [way, List.map_cons, List.foldrM_cons, h1]
      exact e
    · have h2 : (cs.map fun c => c.before.length).foldr enterAgain ⟨t, []⟩ = _ := h2
      simp only [way, List.map_cons, List.foldr_cons, h2, enterAgain, e, Option.getD_some]

theorem s26_lookups : S26_lookups.{u, v, w} := by
  intro N A C z k valueAt value h has
  have depth := depth_lt z
  have size : z.root.size = _ := total_below (⟨z.top, 0⟩ : Stop N A)
  have tree := buildTree_stop value (⟨z.top, 0⟩ : Stop N A)
  have inside : Within z.root.size (⟨z.top, 0⟩ : Stop N A) := by
    exact Nat.le_of_eq (Nat.zero_add _)
  have e := rebuildLevelsStrict_eq valueAt value has (2 ^ k) (Stop.below ⟨z.top, 0⟩) (by omega)
    (Nat.le_refl _) (within_below inside)
  rw [rebuild_eq value z h, rebuildStrict, firstStop, top_eq z (by omega),
    placesOf_eq z (by omega), levelsBelow, stopsBelow_eq _ h, unfold, doubled_eq]
  obtain ⟨y, h1, h2, _⟩ := enter_way z (buildTree value [] 0 z.root) (shape_buildTree ..)
  simp only [e, Option.bind_some, has ⟨z.top, 0⟩ (size_pos _), ← tree]
  rw [h2]
  exact h1

/-! ## `fill` and `valuesOf` -/

mutual
theorem buildTree_map (value : Stop N A → C) (value' : Stop N A → D) (g : C → D) (bound : Nat)
    (same : ∀ s, s.order < bound → value' s = g (value s)) (cs : List (Crumb N A)) (o : Nat) :
    (t : Tree N A) → o + t.size ≤ bound →
      buildTree value' cs o t = (buildTree value cs o t).map g
  | .node a ks, h => by
    simp only [Tree.size] at h
    simp only [buildTree, Tree.map, same ⟨⟨.node a ks, cs⟩, o⟩ (by simp only []; omega),
      buildKids_map value value' g bound same cs a (o + 1) [] ks (by omega)]
theorem buildKids_map (value : Stop N A → C) (value' : Stop N A → D) (g : C → D) (bound : Nat)
    (same : ∀ s, s.order < bound → value' s = g (value s)) (cs : List (Crumb N A)) (a : A)
    (o : Nat) (pre : List (N × Tree N A)) : (ks : List (N × Tree N A)) → o + sizeKids ks ≤ bound →
      buildKids value' cs a o pre ks = mapKids g (buildKids value cs a o pre ks)
  | [], _ => by simp only [buildKids, mapKids]
  | (n, t) :: ks, h => by
    simp only [sizeKids] at h
    simp only [buildKids, mapKids, buildTree_map value value' g bound same _ o t (by omega),
      buildKids_map value value' g bound same cs a (o + t.size) (pre ++ [(n, t)]) ks (by omega)]
end

theorem enterAgain_map (g : C → D) (i : Nat) (y : Zipper N C) :
    enterAgain i (y.map g) = (enterAgain i y).map g := by
  have e := downAt_extend (g ∘ extract) i y
  rw [← map_eq_extend] at e
  have e' : enter i (y.map g) = (enter i y).map (Zipper.map g) := by
    refine e.trans ?_
    congr 1
    funext y'
    exact (map_eq_extend g y').symm
  rw [enterAgain, e', enterAgain]
  cases enter i y <;> rfl

theorem s26_itemAt : S26_itemAt.{u, v, w} := by
  intro N A C z k values h len
  cases values with
  | nil => have := size_pos z.root; rw [List.length_nil] at len; omega
  | cons c cs =>
    have has : ∀ s : Stop N A, s.order < z.root.size →
        (c :: cs)[s.order]? = some ((c :: cs)[s.order]?.getD c) := by
      intro s hs
      rw [List.getElem?_eq_getElem (by omega)]; rfl
    refine ⟨_, s26_lookups N A C z k _ _ h has, ?_⟩
    rw [fill, rebuild_eq _ z h, rebuild_eq _ z h,
      buildTree_map _ _ some z.root.size has [] 0 z.root (by omega)]
    generalize buildTree _ [] 0 z.root = t
    induction way z with
    | nil => rfl
    | cons i is ih => simp only [List.foldr_cons, ih, enterAgain_map]

theorem s26 : S26.{u, v, w} := ⟨s26_model, s26_lookups, s26_itemAt⟩

mutual
theorem buildTree_fill (value : Nat → C) (cs : List (Crumb N A)) (o : Nat) : (t : Tree N A) →
    buildTree (fun s => value s.order) cs o t = fillAt value o t
  | .node a ks => by simp only [buildTree, fillAt, buildKids_fill value cs a _ [] ks]
theorem buildKids_fill (value : Nat → C) (cs : List (Crumb N A)) (a : A) (o : Nat)
    (pre : List (N × Tree N A)) : (ks : List (N × Tree N A)) →
      buildKids (fun s => value s.order) cs a o pre ks = fillKids value o ks
  | [] => by simp only [buildKids, fillKids]
  | (n, t) :: ks => by
    simp only [buildKids, fillKids, buildTree_fill value _ o t,
      buildKids_fill value cs a _ (pre ++ [(n, t)]) ks]
end

/-- The stop of `Code.lean`, which keeps only the tree. -/
def NamedStop.plain (s : NamedStop N A) : Hodos.Stop N A := ⟨s.name, s.order, s.zipper.focus⟩

theorem plain_belowFrom (cs : List (Crumb N A)) (a : A) (o : Nat) (pre ks : List (N × Tree N A)) :
    (belowFrom cs a o pre ks).map NamedStop.plain = stopsFrom o ks := by
  induction ks generalizing o pre with
  | nil => rfl
  | cons p ks ih => simp only [belowFrom, List.map_cons, ih, stopsFrom, NamedStop.plain]

theorem plain_levels {k : Nat} (n : Nat) (level : List (NamedStop N A)) (h : total level ≤ 2 ^ k) :
    (loop (nextLevel k) n level).items.map (List.map NamedStop.plain) =
      levels n (level.map NamedStop.plain) := by
  induction n generalizing level with
  | zero => rfl
  | succ n ih =>
    cases level with
    | nil => rfl
    | cons s level =>
      have next := total_next (s :: level)
      have e : ((s :: level).flatMap fun s => s.toStop.below).map NamedStop.plain =
          ((s :: level).map NamedStop.plain).flatMap Hodos.Stop.below := by
        rw [List.map_flatMap, List.flatMap_map]
        congr 1
        funext s
        exact plain_belowFrom ..
      simp only [loop, nextLevel_eq s level h, List.map_cons (l := (loop _ _ _).items)]
      rw [ih _ (by omega), e]
      rfl

theorem s26_s20 : S26_S20.{u, v} := by
  intro N A C z k h
  have depth := depth_lt z
  have size : z.root.size = _ := total_below (⟨z.top, 0⟩ : Stop N A)
  refine ⟨?_, fun values => ?_⟩
  · have e := plain_levels (k := k) (2 ^ k) (Stop.below ⟨z.top, 0⟩) (by omega)
    rw [Stop.below, plain_belowFrom] at e
    simp only [Nat.zero_add] at e
    rw [valuesOf, firstStop, top_eq z (by omega), levelsBelow, stopsBelow_eq _ h, unfold,
      doubled_eq, Hodos.valuesOf]
    have e' : levels (2 ^ k) (stopsFrom 1 z.root.children) =
        (loop (nextLevel k) (2 ^ k) (Stop.below ⟨z.top, 0⟩)).items.map
          (List.map NamedStop.plain) := e.symm
    rw [e']
    rw [← List.map_flatten]
    generalize (loop (nextLevel k) (2 ^ k) (Stop.below ⟨z.top, 0⟩)).items.flatten = stops
    have pairs : ((0, z.root.value) :: (stops.map NamedStop.plain).map
          fun s => (s.order, s.tree.value)) =
        ((⟨z.top, 0⟩ : Stop N A) :: stops.map NamedStop.toStop).map
          fun s => (s.order, s.zipper.extract) := by
      rw [List.map_cons, List.map_map, List.map_map]; rfl
    refine Eq.trans ?_ (congrArg (fun numbered =>
      (numbered.mergeSort fun a b => decide (a.1 ≤ b.1)).map Prod.snd) pairs.symm)
    rw [← List.map_mergeSort (r := fun a b => decide (a.order ≤ b.order)) (fun _ _ _ _ => rfl),
      List.map_map]
    rfl
  · rw [fill, rebuild_eq _ z h, Zipper.fill, Tree.fill, rebuildTree_eq _ _ _ h, enterAgain_way,
      buildTree_fill (fun o => values[o]?)]

end Hodos.ListCode

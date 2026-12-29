import Zipper.CodeList

/-! S20 (b): the values are taken out, traversed as a list, and put back. -/

namespace Hodos
open Zipper

universe u v w
variable {N : Type u} {A : Type v} {B : Type u} {C : Type w}

/-! ## Effects whose results all satisfy a condition -/

/--
`a` is an effect that gives results with `P` only: it comes from an effect in the
type of those results. This says so for every applicative, without looking into it.
-/
def Always {F : Type u → Type w} [Applicative F] {X : Type u} (P : X → Prop) (a : F X) : Prop :=
  ∃ only : F { x : X // P x }, Subtype.val <$> only = a

section Always
variable {F : Type u → Type w} [Applicative F] [LawfulApplicative F] {X Y Z : Type u}

theorem always_pure {P : X → Prop} {x : X} (h : P x) : Always P (pure x : F X) :=
  ⟨pure ⟨x, h⟩, map_pure _ _⟩

theorem always_true (a : F X) : Always (fun _ => True) a :=
  ⟨(fun x => ⟨x, trivial⟩) <$> a, by rw [Functor.map_map]; exact id_map' a⟩

theorem always_map {P : X → Prop} {Q : Y → Prop} {g : X → Y} {a : F X} (h : Always P a)
    (hg : ∀ x, P x → Q (g x)) : Always Q (g <$> a) := by
  obtain ⟨only, rfl⟩ := h
  exact ⟨(fun x => ⟨g x.1, hg x.1 x.2⟩) <$> only, by simp only [Functor.map_map]⟩

theorem always_seq {P : (X → Y) → Prop} {Q : X → Prop} {R : Y → Prop} {g : F (X → Y)} {a : F X}
    (hg : Always P g) (ha : Always Q a) (h : ∀ g x, P g → Q x → R (g x)) :
    Always R (g <*> a) := by
  obtain ⟨only, rfl⟩ := hg
  obtain ⟨only', rfl⟩ := ha
  refine ⟨(fun g x => ⟨g.1 x.1, h _ _ g.2 x.2⟩) <$> only <*> only', ?_⟩
  simp only [map_seq_nf, seq_map_nf, Functor.map_map, Function.comp_def]

/-- Two functions that agree wherever `P` holds do the same to such an effect. -/
theorem always_congr {P : X → Prop} {g h : X → Y} {a : F X} (ha : Always P a)
    (e : ∀ x, P x → g x = h x) : g <$> a = h <$> a := by
  obtain ⟨only, rfl⟩ := ha
  simp only [Functor.map_map]
  congr 1
  funext x
  exact e x.1 x.2

end Always

/-! ## `valuesOf` is the order of S16 -/

mutual
/-- The values in reading order, by recursion. -/
def Tree.values : Tree N A → List A
  | .node a ks => a :: valuesKids ks
def valuesKids : List (N × Tree N A) → List A
  | [] => []
  | (_, t) :: ks => t.values ++ valuesKids ks
end

mutual
theorem collect_values : (t : Tree N A) → (t.traverse (B := B) collect).items = t.values
  | .node a ks => congrArg (a :: ·) (collect_valuesKids ks)
theorem collect_valuesKids : (ks : List (N × Tree N A)) →
    (traverseKids (B := B) collect ks).items = valuesKids ks
  | [] => rfl
  | (_, t) :: ks =>
    (congrArg (· ++ _) (collect_values t)).trans (congrArg (t.values ++ ·) (collect_valuesKids ks))
end

mutual
theorem length_values : (t : Tree N A) → t.values.length = t.size
  | .node a ks => by
    simp only [Tree.values, List.length_cons, length_valuesKids ks, Tree.size, Nat.add_comm]
theorem length_valuesKids : (ks : List (N × Tree N A)) → (valuesKids ks).length = sizeKids ks
  | [] => rfl
  | (_, t) :: ks => by
    simp only [valuesKids, List.length_append, length_values t, length_valuesKids ks, sizeKids]
end

theorem size_pos (t : Tree N A) : 0 < t.size := by
  cases t; simp only [Tree.size]; omega

theorem size_stopsFrom {o : Nat} {ks : List (N × Tree N A)} {s : Stop N A}
    (h : s ∈ stopsFrom o ks) : s.tree.size ≤ sizeKids ks := by
  induction ks generalizing o with
  | nil => simp [stopsFrom] at h
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    simp only [stopsFrom, List.mem_cons] at h
    simp only [sizeKids]
    rcases h with rfl | h
    · simp
    · have := ih h; omega

theorem size_below {s s' : Stop N A} (h : s' ∈ s.below) : s'.tree.size < s.tree.size := by
  have := size_stopsFrom h
  obtain ⟨n, o, ⟨a, ks⟩⟩ := s
  simp only [Tree.children] at this
  simp only [Tree.size]
  omega

/-- The entries below a level are smaller, so there is an end. -/
theorem size_next {steps : Nat} {ss : List (Stop N A)}
    (h : ∀ s ∈ ss, s.tree.size ≤ steps + 1) :
    ∀ s ∈ ss.flatMap Stop.below, s.tree.size ≤ steps := by
  intro s' hs'
  obtain ⟨s, hs, hb⟩ := List.mem_flatMap.1 hs'
  have := h s hs
  have := size_below hb
  omega

theorem no_stops {ss : List (Stop N A)} (h : ∀ s ∈ ss, s.tree.size ≤ 0) : ss = [] := by
  cases ss with
  | nil => rfl
  | cons s ss =>
    have := h s List.mem_cons_self
    have := size_pos s.tree
    omega

mutual
/-- Each value with its number, by recursion. -/
def Tree.numbered (o : Nat) : Tree N A → List (Nat × A)
  | .node a ks => (o, a) :: numberedKids (o + 1) ks
def numberedKids (o : Nat) : List (N × Tree N A) → List (Nat × A)
  | [] => []
  | (_, t) :: ks => t.numbered o ++ numberedKids (o + t.size) ks
end

mutual
theorem numbered_values (o : Nat) : (t : Tree N A) → (t.numbered o).map Prod.snd = t.values
  | .node a ks => by
    simp only [Tree.numbered, List.map_cons, numberedKids_values (o + 1) ks, Tree.values]
theorem numberedKids_values (o : Nat) : (ks : List (N × Tree N A)) →
    (numberedKids o ks).map Prod.snd = valuesKids ks
  | [] => rfl
  | (_, t) :: ks => by
    simp only [numberedKids, List.map_append, numbered_values o t, numberedKids_values _ ks,
      valuesKids]
end

mutual
theorem numbered_range (o : Nat) : (t : Tree N A) → ∀ p ∈ t.numbered o,
    o ≤ p.1 ∧ p.1 < o + t.size
  | .node a ks => by
    intro p hp
    simp only [Tree.numbered, List.mem_cons] at hp
    simp only [Tree.size]
    rcases hp with rfl | hp
    · simp only []; omega
    · have := numberedKids_range (o + 1) ks p hp; omega
theorem numberedKids_range (o : Nat) : (ks : List (N × Tree N A)) → ∀ p ∈ numberedKids o ks,
    o ≤ p.1 ∧ p.1 < o + sizeKids ks
  | [] => by intro p hp; simp [numberedKids] at hp
  | (_, t) :: ks => by
    intro p hp
    simp only [numberedKids, List.mem_append] at hp
    simp only [sizeKids]
    rcases hp with hp | hp
    · have := numbered_range o t p hp; omega
    · have := numberedKids_range (o + t.size) ks p hp; omega
end

mutual
theorem numbered_sorted (o : Nat) :
    (t : Tree N A) → (t.numbered o).Pairwise fun p q => p.1 < q.1
  | .node a ks => by
    refine List.pairwise_cons.2 ⟨fun p hp => ?_, numberedKids_sorted (o + 1) ks⟩
    have := numberedKids_range (o + 1) ks p hp
    simp only []; omega
theorem numberedKids_sorted (o : Nat) :
    (ks : List (N × Tree N A)) → (numberedKids o ks).Pairwise fun p q => p.1 < q.1
  | [] => List.Pairwise.nil
  | (_, t) :: ks => by
    refine List.pairwise_append.2 ⟨numbered_sorted o t, numberedKids_sorted _ ks, ?_⟩
    intro p hp q hq
    have := numbered_range o t p hp
    have := numberedKids_range (o + t.size) ks q hq
    omega
end

/-- The number and the value of a stop. -/
def Stop.pair (s : Stop N A) : Nat × A := (s.order, s.tree.value)

theorem numberedKids_stops (o : Nat) (ks : List (N × Tree N A)) :
    numberedKids o ks = (stopsFrom o ks).flatMap fun s => s.tree.numbered s.order := by
  induction ks generalizing o with
  | nil => rfl
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    simp only [numberedKids, stopsFrom, List.flatMap_cons, ih]

theorem numbered_stop (s : Stop N A) : s.tree.numbered s.order =
    s.pair :: s.below.flatMap fun s => s.tree.numbered s.order := by
  obtain ⟨n, o, ⟨a, ks⟩⟩ := s
  simp only [Tree.numbered, numberedKids_stops]
  rfl

/-- A level and all below it, in either order. -/
theorem level_perm (ss : List (Stop N A)) :
    (ss.map Stop.pair ++ (ss.flatMap Stop.below).flatMap fun s => s.tree.numbered s.order).Perm
      (ss.flatMap fun s => s.tree.numbered s.order) := by
  induction ss with
  | nil => exact List.Perm.refl _
  | cons s ss ih =>
    simp only [List.map_cons, List.flatMap_cons, List.flatMap_append, numbered_stop s,
      List.cons_append]
    refine List.Perm.cons _ ?_
    refine List.perm_append_comm_assoc _ _ _ |>.trans ?_
    exact List.Perm.append_left _ ih

theorem levels_perm (steps : Nat) (ss : List (Stop N A)) (h : ∀ s ∈ ss, s.tree.size ≤ steps) :
    ((levels steps ss).flatten.map Stop.pair).Perm
      (ss.flatMap fun s => s.tree.numbered s.order) := by
  induction steps generalizing ss with
  | zero => rw [no_stops h]; exact List.Perm.refl _
  | succ steps ih =>
    cases ss with
    | nil => exact List.Perm.refl _
    | cons s ss =>
      simp only [levels, List.flatten_cons, List.map_append]
      exact (List.Perm.append_left _ (ih _ (size_next h))).trans (level_perm (s :: ss))

theorem size_children {steps : Nat} {t : Tree N A} (h : t.size ≤ steps) :
    ∀ s ∈ stopsFrom 1 t.children, s.tree.size ≤ steps := by
  intro s hs
  have := size_stopsFrom hs
  obtain ⟨a, ks⟩ := t
  simp only [Tree.children] at this
  simp only [Tree.size] at h
  omega

theorem valuesOf_eq (steps : Nat) (t : Tree N A) (h : t.size ≤ steps) :
    valuesOf steps t = t.values := by
  have perm := levels_perm steps _ (size_children h)
  rw [← numbered_values 0 t]
  simp only [valuesOf]
  congr 1
  have e : t.numbered 0 = (0, t.value) :: numberedKids 1 t.children := by cases t; rfl
  have perm' : ((0, t.value) :: (levels steps (stopsFrom 1 t.children)).flatten.map Stop.pair).Perm
      (t.numbered 0) := by
    rw [e, numberedKids_stops]; exact perm.cons _
  have sorted := numbered_sorted 0 t
  refine List.Perm.eq_of_pairwise (le := fun a b => a.1 ≤ b.1) ?_ ?_
    (sorted.imp fun h => Nat.le_of_lt h) ((List.mergeSort_perm _ _).trans perm')
  · intro a b ha hb hab hba
    have ha := ((List.mergeSort_perm _ _).trans perm').mem_iff.1 ha
    have key := Nat.le_antisymm hab hba
    have inj : ∀ l : List (Nat × A), l.Pairwise (fun p q => p.1 < q.1) →
        ∀ a ∈ l, ∀ b ∈ l, a.1 = b.1 → a = b := by
      intro l hl
      induction l with
      | nil => intro a ha; cases ha
      | cons p l ih =>
        have hp := List.pairwise_cons.1 hl
        intro a ha b hb e
        rcases List.mem_cons.1 ha with h1 | h1 <;> rcases List.mem_cons.1 hb with h2 | h2
        · rw [h1, h2]
        · have := hp.1 b h2; rw [← h1] at this; omega
        · have := hp.1 a h1; rw [← h2] at this; omega
        · exact ih hp.2 a h1 b h2 e
    exact inj _ sorted a ha b hb key
  · have s := List.pairwise_mergeSort (le := fun a b : Nat × A => decide (a.1 ≤ b.1))
      (fun a b c h1 h2 => by simp only [decide_eq_true_eq] at *; omega)
      (fun a b => by simp only [Bool.or_eq_true, decide_eq_true_eq]; omega)
      ((0, t.value) :: (levels steps (stopsFrom 1 t.children)).flatten.map Stop.pair)
    exact s.imp fun h => by simpa using h

/-! ## `fill`, by recursion -/

mutual
/-- The tree with the number `o` for its top, and new values by number. -/
def fillAt (value : Nat → C) (o : Nat) : Tree N A → Tree N C
  | .node _ ks => .node (value o) (fillKids value (o + 1) ks)
def fillKids (value : Nat → C) (o : Nat) : List (N × Tree N A) → List (N × Tree N C)
  | [] => []
  | (n, t) :: ks => (n, fillAt value o t) :: fillKids value (o + t.size) ks
end

def Stop.filled (value : Nat → C) (s : Stop N A) : N × Tree N C :=
  (s.name, fillAt value s.order s.tree)

theorem fillKids_stops (value : Nat → C) (o : Nat) (ks : List (N × Tree N A)) :
    fillKids value o ks = (stopsFrom o ks).map (Stop.filled value) := by
  induction ks generalizing o with
  | nil => rfl
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    simp only [fillKids, stopsFrom, List.map_cons, ih, Stop.filled]

theorem length_stopsFrom (o : Nat) (ks : List (N × Tree N A)) :
    (stopsFrom o ks).length = ks.length := by
  induction ks generalizing o with
  | nil => rfl
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    simp only [stopsFrom, List.length_cons, ih]

/-- Each entry takes its own part of the entries below, which begins at `start`. -/
theorem rebuildLevel_eq (value : Nat → C) (ss : List (Stop N A)) (taken : List (N × Tree N C)) :
    rebuildLevel value (taken ++ (ss.flatMap Stop.below).map (Stop.filled value)) taken.length ss =
      ss.map (Stop.filled value) := by
  induction ss generalizing taken with
  | nil => rfl
  | cons s ss ih =>
    have len : (s.below.map (Stop.filled value)).length = s.tree.children.length := by
      rw [List.length_map, Stop.below, length_stopsFrom]
    have next := ih (taken ++ s.below.map (Stop.filled value))
    rw [List.length_append, len, List.append_assoc] at next
    simp only [rebuildLevel, List.flatMap_cons, List.map_append, List.map_cons, next,
      List.drop_left]
    rw [List.take_append_of_le_length (Nat.le_of_eq len.symm), List.take_of_length_le
      (Nat.le_of_eq len), Stop.below, ← fillKids_stops]
    congr 1
    obtain ⟨n, o, ⟨a, ks⟩⟩ := s
    rfl

theorem rebuildLevels_eq (value : Nat → C) (steps : Nat) (ss : List (Stop N A))
    (h : ∀ s ∈ ss, s.tree.size ≤ steps) :
    (levels steps ss).foldr (fun level below => rebuildLevel value below 0 level) [] =
      ss.map (Stop.filled value) := by
  induction steps generalizing ss with
  | zero => rw [no_stops h]; rfl
  | succ steps ih =>
    cases ss with
    | nil => rfl
    | cons s ss =>
      simp only [levels, List.foldr_cons]
      rw [ih _ (size_next h)]
      exact rebuildLevel_eq value (s :: ss) []

theorem rebuildTree_eq (value : Nat → C) (steps : Nat) (t : Tree N A) (h : t.size ≤ steps) :
    rebuildTree steps value t = fillAt value 0 t := by
  rw [rebuildTree, rebuildLevels_eq value steps _ (size_children h), ← fillKids_stops]
  cases t; rfl

/-! ## Putting the values of a tree back into its shape -/

theorem shape_node {a : A} {ks : List (N × Tree N A)} {y : Tree N C}
    (h : y.shape = (Tree.node a ks).shape) : ∃ b ls, y = .node b ls ∧
      mapKids (fun _ => ()) ls = mapKids (fun _ => ()) ks := by
  obtain ⟨b, ls⟩ := y
  simp only [Tree.shape, Tree.map, Tree.node.injEq, true_and] at h
  exact ⟨b, ls, rfl, h⟩

mutual
theorem size_shape : (t : Tree N A) → (y : Tree N C) → y.shape = t.shape → y.size = t.size
  | .node a ks, y, h => by
    obtain ⟨b, ls, rfl, h'⟩ := shape_node h
    simp only [Tree.size, sizeKids_shape ks ls h']
theorem sizeKids_shape : (ks : List (N × Tree N A)) → (ls : List (N × Tree N C)) →
    mapKids (fun _ => ()) ls = mapKids (fun _ => ()) ks → sizeKids ls = sizeKids ks
  | [], [], _ => rfl
  | [], _ :: _, h => by simp [mapKids] at h
  | _ :: _, [], h => by simp [mapKids] at h
  | (n, t) :: ks, (m, y) :: ls, h => by
    simp only [mapKids, List.cons.injEq, Prod.mk.injEq] at h
    simp only [sizeKids, size_shape t y h.1.2, sizeKids_shape ks ls h.2]
end

mutual
theorem fillAt_values (value : Nat → Option C) (o : Nat) : (t : Tree N A) → (y : Tree N C) →
    y.shape = t.shape → (∀ i, i < y.size → value (o + i) = y.values[i]?) →
      fillAt value o t = y.map some
  | .node a ks, y, h, hv => by
    obtain ⟨b, ls, rfl, h'⟩ := shape_node h
    have top := hv 0 (size_pos _)
    simp only [Nat.add_zero, Tree.values, List.getElem?_cons_zero] at top
    simp only [fillAt, Tree.map, top]
    rw [fillKids_values value (o + 1) ks ls h' fun i hi => ?_]
    have := hv (i + 1) (by simp only [Tree.size]; omega)
    simpa only [Tree.values, List.getElem?_cons_succ, Nat.add_assoc, Nat.add_comm 1 i] using this
theorem fillKids_values (value : Nat → Option C) (o : Nat) : (ks : List (N × Tree N A)) →
    (ls : List (N × Tree N C)) → mapKids (fun _ => ()) ls = mapKids (fun _ => ()) ks →
      (∀ i, i < sizeKids ls → value (o + i) = (valuesKids ls)[i]?) →
        fillKids value o ks = mapKids some ls
  | [], [], _, _ => rfl
  | [], _ :: _, h, _ => by simp [mapKids] at h
  | _ :: _, [], h, _ => by simp [mapKids] at h
  | (n, t) :: ks, (m, y) :: ls, h, hv => by
    simp only [mapKids, List.cons.injEq, Prod.mk.injEq] at h
    have size := size_shape t y h.1.2
    simp only [fillKids, mapKids, h.1.1]
    rw [fillAt_values value o t y h.1.2 fun i hi => ?_,
      fillKids_values value (o + t.size) ks ls h.2 fun i hi => ?_]
    · have := hv (y.size + i) (by simp only [sizeKids]; omega)
      rw [valuesKids, List.getElem?_append_right (by rw [length_values]; omega), length_values,
        Nat.add_sub_cancel_left] at this
      rw [← size, Nat.add_assoc, this]
    · have := hv i (by simp only [sizeKids]; omega)
      rw [this, valuesKids, List.getElem?_append_left (by rw [length_values]; exact hi)]
end

/-- `fill t` gives `y` back from its values, if `y` has the shape of `t`. -/
theorem fill_values (steps : Nat) (t : Tree N A) (y : Tree N B) (h : t.size ≤ steps)
    (hy : y.shape = t.shape) : t.fill steps y.values = y.map some := by
  rw [Tree.fill, rebuildTree_eq _ steps t h]
  exact fillAt_values _ 0 t y hy fun i _ => by rw [Nat.zero_add]

/-! ## The way back to the focus -/

theorem length_mapKids (f : A → C) (ks : List (N × Tree N A)) :
    (mapKids f ks).length = ks.length := by
  induction ks with
  | nil => rfl
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    simp only [mapKids, List.length_cons, ih]

theorem indexes_map (f : A → C) (z : Zipper N A) : (z.map f).indexes = z.indexes := by
  simp only [indexes, Zipper.map, List.map_map, Function.comp_def, length_mapKids]

theorem root_map (f : A → C) (z : Zipper N A) : (z.map f).root = z.root.map f := by
  rw [map_eq_extend, root_extend, map_eq_extendTree]

theorem enterAgain_indexes (z : Zipper N A) : z.indexes.foldl enterAgain z.top = z := by
  obtain ⟨t, cs⟩ := z
  induction cs generalizing t with
  | nil => rfl
  | cons c cs ih =>
    have above := ih (plug c t)
    have e : (Zipper.mk t (c :: cs)).top = (Zipper.mk (plug c t) cs).top := rfl
    have i : (Zipper.mk t (c :: cs)).indexes =
        (Zipper.mk (plug c t) cs).indexes ++ [c.before.length] := by
      simp only [indexes, List.map_cons, List.reverse_cons]
    rw [e, i, List.foldl_append, above]
    simp [enterAgain, downAt, plug, Tree.children, Tree.value]

theorem zipper_fill_values (steps : Nat) (z : Zipper N A) (y : Zipper N B)
    (h : z.root.size ≤ steps) (hy : y.root.shape = z.root.shape ∧ y.indexes = z.indexes) :
    z.fill steps y.root.values = y.map some := by
  rw [Zipper.fill, fill_values steps _ _ h hy.1, ← hy.2, ← indexes_map some, ← root_map]
  exact enterAgain_indexes (y.map some)

/-! ## The factorization -/

section Factor
variable {F : Type u → Type w} [Applicative F] [LawfulApplicative F]

mutual
theorem values_traverse (f : A → F B) : (t : Tree N A) →
    (fun y : Tree N B => y.values) <$> t.traverse f = traverseList f t.values
  | .node a ks => by
    simp only [Tree.traverse, Tree.values, traverseList, ← valuesKids_traverse f ks]
    simp only [map_seq_nf, seq_map_nf, Functor.map_map, Function.comp_def, Tree.values]
theorem valuesKids_traverse (f : A → F B) : (ks : List (N × Tree N A)) →
    (fun ls : List (N × Tree N B) => valuesKids ls) <$> traverseKids f ks =
      traverseList f (valuesKids ks)
  | [] => by simp only [traverseKids, valuesKids, traverseList, map_pure]
  | (n, t) :: ks => by
    simp only [traverseKids, valuesKids, ← traverseList_append, ← valuesKids_traverse f ks,
      ← values_traverse f t]
    simp only [map_seq_nf, seq_map_nf, Functor.map_map, Function.comp_def, valuesKids]
end

mutual
theorem always_shape (f : A → F B) : (t : Tree N A) →
    Always (fun y : Tree N B => y.shape = t.shape) (t.traverse f)
  | .node a ks => by
    refine always_seq (P := fun g => ∀ ls, mapKids (fun _ => ()) ls = mapKids (fun _ => ()) ks →
      (g ls).shape = (Tree.node a ks).shape) (always_map (always_true (f a)) ?_)
      (always_shapeKids f ks) fun g ls hg hl => hg ls hl
    intro b _ ls hl
    simp only [Tree.shape, Tree.map, hl]
theorem always_shapeKids (f : A → F B) : (ks : List (N × Tree N A)) →
    Always (fun ls : List (N × Tree N B) =>
      mapKids (fun _ => ()) ls = mapKids (fun _ => ()) ks) (traverseKids f ks)
  | [] => always_pure rfl
  | (n, t) :: ks => by
    refine always_seq (P := fun g => ∀ ls, mapKids (fun _ => ()) ls = mapKids (fun _ => ()) ks →
      mapKids (fun _ => ()) (g ls) = mapKids (fun _ => ()) ((n, t) :: ks))
      (always_map (always_shape f t) ?_) (always_shapeKids f ks) fun g ls hg hl => hg ls hl
    intro y hy ls hl
    simp only [Tree.shape] at hy
    simp only [mapKids, hy, hl]
end

theorem tree_factor (f : A → F B) (t : Tree N A) (steps : Nat) (h : t.size ≤ steps) :
    (fun bs : List B => t.fill steps bs) <$> traverseList f t.values =
      (fun y : Tree N B => y.map some) <$> t.traverse f := by
  rw [← values_traverse, Functor.map_map]
  exact always_congr (always_shape f t) fun y hy => fill_values steps t y h hy

/-- The shape of the whole tree, and the way to the focus by index. -/
def Alike (z : Zipper N A) (y : Zipper N B) : Prop :=
  y.root.shape = z.root.shape ∧ y.indexes = z.indexes

theorem always_crumbs (f : A → F B) (cs : List (Crumb N A)) (t : Tree N A)
    (ds : List (Crumb N A)) (inner : F (Zipper N B)) (h : Always (Alike ⟨t, ds⟩) inner) :
    Always (Alike ⟨t, ds ++ cs⟩) (traverseCrumbs f cs inner) := by
  induction cs generalizing ds inner with
  | nil => simpa only [traverseCrumbs, List.append_nil] using h
  | cons c cs ih =>
    have next : Always (Alike ⟨t, ds ++ [c]⟩) (traverseCrumb f c inner) := by
      refine always_seq (P := fun g : List (N × Tree N B) → Zipper N B => ∀ r, mapKids (fun _ => ()) r =
          mapKids (fun _ => ()) c.after → Alike ⟨t, ds ++ [c]⟩ (g r))
        (always_seq (P := fun g : Zipper N B → List (N × Tree N B) → Zipper N B =>
            ∀ y, Alike ⟨t, ds⟩ y → ∀ r, mapKids (fun _ => ()) r =
            mapKids (fun _ => ()) c.after → Alike ⟨t, ds ++ [c]⟩ (g y r))
          (always_seq (P := fun g : List (N × Tree N B) → Zipper N B → List (N × Tree N B) →
              Zipper N B => ∀ b, mapKids (fun _ => ()) b =
              mapKids (fun _ => ()) c.before → ∀ y, Alike ⟨t, ds⟩ y → ∀ r,
                mapKids (fun _ => ()) r = mapKids (fun _ => ()) c.after →
                  Alike ⟨t, ds ++ [c]⟩ (g b y r))
            (always_map (always_true (f c.value)) ?_) (always_shapeKids f c.before)
            fun g b hg hb => hg b hb)
          h fun g y hg hy => hg y hy)
        (always_shapeKids f c.after) fun g r hg hr => hg r hr
      intro a _ b hb y hy r hr
      have hroot : (Zipper.mk t (ds ++ [c])).root = plug c (Zipper.mk t ds).root := by
        simp only [root]
        clear h ih hy
        induction ds generalizing t with
        | nil => rfl
        | cons d ds ih => exact ih _
      have hlen : b.length = c.before.length := by
        rw [← length_mapKids (fun _ => ()) b, hb, length_mapKids]
      have hs := hy.1
      have hi := hy.2
      simp only [Tree.shape] at hs
      simp only [indexes] at hi
      refine ⟨?_, ?_⟩
      · simp only [root_under, hroot, Tree.shape, plug, Tree.map, mapKids_append, mapKids, hb, hs,
          hr]
      · simp only [indexes, Zipper.under, List.map_append, List.map_cons, List.map_nil,
          List.reverse_append, List.reverse_cons, List.reverse_nil, List.nil_append,
          List.cons_append, hlen, hi]
    have := ih (ds ++ [c]) _ next
    simpa only [traverseCrumbs, List.append_assoc, List.cons_append, List.nil_append] using this

theorem always_alike (f : A → F B) (z : Zipper N A) : Always (Alike z) (z.traverse f) :=
  always_crumbs f z.crumbs z.focus [] _
    (always_map (always_shape f z.focus) fun _ hy => ⟨hy, rfl⟩)

theorem zipper_factor (f : A → F B) (z : Zipper N A) (steps : Nat) (h : z.root.size ≤ steps) :
    (fun bs : List B => z.fill steps bs) <$> traverseList f z.root.values =
      (fun y : Zipper N B => y.map some) <$> z.traverse f := by
  rw [← values_traverse, ← s15 N A B F f z, Functor.map_map, Functor.map_map]
  exact always_congr (always_alike f z) fun y hy => zipper_fill_values steps z y h hy

theorem always_length (f : A → F B) (items : List A) :
    Always (fun bs : List B => bs.length = items.length) (traverseList f items) := by
  induction items with
  | nil => exact always_pure rfl
  | cons a as ih =>
    refine always_seq (P := fun g => ∀ bs, bs.length = as.length → (g bs).length = as.length + 1)
      (always_map (always_true (f a)) ?_) ih fun g bs hg hb => hg bs hb
    intro b _ bs hb
    simp only [List.length_cons, hb]

end Factor

theorem s20_length : S20_length.{u, v, w} := fun _ _ _ _ _ f items => always_length f items

theorem s20b : S20b.{u, v, w} := by
  intro N A B F _ _ f steps
  refine ⟨fun t h => ⟨?_, ?_⟩, fun z h => ?_⟩
  · rw [valuesOf_eq steps t h, collect_values]
  · rw [valuesOf_eq steps t h]; exact tree_factor f t steps h
  · rw [valuesOf_eq steps _ h]; exact zipper_factor f z steps h

theorem s20 : S20.{u, v, w} := by
  intro N A B F _ _ f k
  have zip : ∀ z : Zipper N A, z.root.size ≤ 2 ^ k →
      z.traverseCode k f = (fun y : Zipper N B => y.map some) <$> z.traverse f := by
    intro z h
    have len : (valuesOf (2 ^ k) z.root).length ≤ 2 ^ k := by
      rw [valuesOf_eq _ _ h, length_values]; exact h
    rw [Zipper.traverseCode, (s20a A B F f _ k).2 len]
    exact (s20b N A B F f (2 ^ k)).2 z h
  refine ⟨fun t h => ?_, zip⟩
  rw [Tree.traverseCode, zip ⟨t, []⟩ h]
  simp only [Zipper.traverse, traverseCrumbs, Functor.map_map]
  rfl

end Hodos

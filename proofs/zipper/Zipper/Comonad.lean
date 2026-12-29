import Zipper.Navigate

/-! S8, S9, and S10: the comonad and the lens. None needs `WF`. -/

namespace Hodos
open Zipper

universe u v w
variable {N : Type u} {A : Type v} {B : Type w} {C : Type w}

theorem extendKids_append (f : Zipper N A → B) (cs : List (Crumb N A)) (a : A)
    (pre xs ys post : List (N × Tree N A)) :
    extendKids f cs a pre (xs ++ ys) post =
      extendKids f cs a pre xs (ys ++ post) ++ extendKids f cs a (pre ++ xs) ys post := by
  induction xs generalizing pre with
  | nil => simp [extendKids]
  | cons p xs ih =>
    obtain ⟨n, t⟩ := p
    simp only [List.cons_append, extendKids, ih, List.append_assoc, List.nil_append]

theorem extendKids_names (f : Zipper N A → B) (cs : List (Crumb N A)) (a : A)
    (pre ks post : List (N × Tree N A)) :
    names (extendKids f cs a pre ks post) = names ks := by
  induction ks generalizing pre with
  | nil => simp [extendKids, names]
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    have := ih (pre ++ [(n, t)])
    simp only [names] at this
    simp only [extendKids, names, List.map_cons, this]

/-- The three parts of a list of children, each with the context it has there. -/
theorem extendKids_split (f : Zipper N A → B) (cs : List (Crumb N A)) (a : A)
    (b : List (N × Tree N A)) (n : N) (t : Tree N A) (r : List (N × Tree N A)) :
    extendKids f cs a [] (b ++ (n, t) :: r) [] =
      extendKids f cs a [] b ((n, t) :: r) ++
        (n, extendTree f (⟨n, a, b, r⟩ :: cs) t) :: extendKids f cs a (b ++ [(n, t)]) r [] := by
  rw [extendKids_append]
  simp only [List.append_nil, List.nil_append, extendKids]

/-- `extend` commutes with one step up. -/
theorem extendTree_plug (f : Zipper N A → B) (c : Crumb N A) (cs : List (Crumb N A))
    (t : Tree N A) : extendTree f cs (plug c t) =
      plug ⟨c.name, f ⟨plug c t, cs⟩, extendKids f cs c.value [] c.before ((c.name, t) :: c.after),
        extendKids f cs c.value (c.before ++ [(c.name, t)]) c.after []⟩
        (extendTree f (c :: cs) t) := by
  simp only [plug, extendTree, extendKids_split]

theorem root_extend (f : Zipper N A → B) (z : Zipper N A) :
    (extend f z).root = extendTree f [] z.root := by
  obtain ⟨t, cs⟩ := z
  simp only [root, extend]
  induction cs generalizing t with
  | nil => rfl
  | cons c cs ih =>
    simp only [extendCrumbs, rebuild]
    rw [← ih (plug c t), extendTree_plug]

theorem top_extend (f : Zipper N A → B) (z : Zipper N A) :
    (extend f z).top = extend f z.top := by
  simp only [top, root_extend]; rfl

theorem path_extend (f : Zipper N A → B) (z : Zipper N A) : (extend f z).path = z.path := by
  obtain ⟨t, cs⟩ := z
  simp only [path, extend]
  congr 1
  induction cs generalizing t with
  | nil => rfl
  | cons c cs ih => simp only [extendCrumbs, List.map_cons, ih]

/-- `extend` commutes with `down`, failures included. -/
theorem down_extend [DecidableEq N] (f : Zipper N A → B) (n : N) (z : Zipper N A) :
    down n (extend f z) = (down n z).map (extend f) := by
  obtain ⟨⟨a, ks⟩, cs⟩ := z
  simp only [down, extend, extendTree, Tree.children, Tree.value]
  cases h : findChild n ks with
  | some r =>
    obtain ⟨b, t, r⟩ := r
    obtain ⟨rfl, hn⟩ := findChild_some h
    rw [extendKids_split, findChild_split (by rwa [extendKids_names])]
    rfl
  | none =>
    cases h' : findChild n (extendKids f cs a [] ks []) with
    | none => rfl
    | some r =>
      obtain ⟨b, t, r⟩ := r
      have hm : n ∈ names ks := by
        rw [← extendKids_names f cs a [] ks [], (findChild_some h').1]
        simp [names]
      obtain ⟨r', hr⟩ := findChild_mem hm
      rw [h] at hr; cases hr

theorem follow_extend [DecidableEq N] (f : Zipper N A → B) (q : List N) (z : Zipper N A) :
    follow q (extend f z) = (follow q z).map (extend f) := by
  induction q generalizing z with
  | nil => rfl
  | cons n q ih =>
    simp only [follow, down_extend]
    cases down n z with
    | none => rfl
    | some y => exact ih y

theorem extract_extend (f : Zipper N A → B) (z : Zipper N A) : extract (extend f z) = f z := by
  obtain ⟨⟨a, ks⟩, cs⟩ := z
  rfl

mutual
theorem shape_extendTree (f : Zipper N A → B) (cs : List (Crumb N A)) :
    (t : Tree N A) → (extendTree f cs t).map (fun _ => ()) = t.map fun _ => ()
  | .node a ks => by
    simp only [extendTree, Tree.map, shape_extendKids f cs a [] ks []]
theorem shape_extendKids (f : Zipper N A → B) (cs : List (Crumb N A)) (a : A)
    (pre : List (N × Tree N A)) :
    (ks post : List (N × Tree N A)) →
      mapKids (fun _ => ()) (extendKids f cs a pre ks post) = mapKids (fun _ => ()) ks
  | [], _ => rfl
  | (n, t) :: ks, post => by
    simp only [extendKids, mapKids, shape_extendTree f _ t,
      shape_extendKids f cs a (pre ++ [(n, t)]) ks post]
end

theorem s8 : S8.{u, v, w} := by
  intro N A B _ f z
  refine ⟨fun q => ?_, ?_, path_extend f z⟩
  · simp only [focusAt, top_extend, follow_extend, Option.map_map]
    congr 1; funext y; exact extract_extend f y
  · simp only [Tree.shape, root_extend, shape_extendTree]

theorem s8_reach : S8_reach.{u, v} := fun _ _ _ _ wf => focusAt_path (fresh_of_wf wf)

/-! By position. -/

theorem at_split {T : Type u} (b : List T) (p : T) (r : List T) {i : Nat} (h : b.length = i) :
    (b ++ p :: r)[i]? = some p ∧ (b ++ p :: r).take i = b ∧
      (b ++ p :: r).drop (i + 1) = r := by
  subst h
  refine ⟨by simp, by simp, ?_⟩
  rw [List.drop_append]
  simp

theorem length_extendKids (f : Zipper N A → B) (cs : List (Crumb N A)) (a : A)
    (pre ks post : List (N × Tree N A)) :
    (extendKids f cs a pre ks post).length = ks.length := by
  have := congrArg List.length (extendKids_names f cs a pre ks post)
  simpa [names] using this

theorem downAt_extend (f : Zipper N A → B) (i : Nat) (z : Zipper N A) :
    downAt i (extend f z) = (downAt i z).map (extend f) := by
  obtain ⟨⟨a, ks⟩, cs⟩ := z
  simp only [downAt, extend, extendTree, Tree.children, Tree.value]
  by_cases h : i < ks.length
  · obtain ⟨b, ⟨n, t⟩, r, rfl, hb⟩ : ∃ b p r, ks = b ++ p :: r ∧ b.length = i :=
      ⟨ks.take i, ks[i], ks.drop (i + 1), by simp, by rw [List.length_take]; omega⟩
    obtain ⟨h1, h2, h3⟩ := at_split b (n, t) r hb
    rw [h1, h2, h3, extendKids_split]
    obtain ⟨k1, k2, k3⟩ := at_split (extendKids f cs a [] b ((n, t) :: r))
      (n, extendTree f (⟨n, a, b, r⟩ :: cs) t) (extendKids f cs a (b ++ [(n, t)]) r [])
      ((length_extendKids ..).trans hb)
    rw [k1, k2, k3]
    rfl
  · have h' : (extendKids f cs a [] ks []).length ≤ i := by rw [length_extendKids]; omega
    rw [List.getElem?_eq_none (Nat.le_of_not_lt h), List.getElem?_eq_none h']
    rfl

theorem followAt_extend (f : Zipper N A → B) (is : List Nat) (z : Zipper N A) :
    followAt is (extend f z) = (followAt is z).map (extend f) := by
  induction is generalizing z with
  | nil => rfl
  | cons i is ih =>
    simp only [followAt, downAt_extend]
    cases downAt i z with
    | none => rfl
    | some y => exact ih y

theorem followAt_append (is js : List Nat) (z : Zipper N A) :
    followAt (is ++ js) z = (followAt is z).bind (followAt js) := by
  induction is generalizing z with
  | nil => rfl
  | cons i is ih =>
    simp only [List.cons_append, followAt]
    cases downAt i z with
    | none => rfl
    | some y => exact ih y

theorem reach_pos (z : Zipper N A) : ∃ is, followAt is z.top = some z := by
  obtain ⟨t, cs⟩ := z
  induction cs generalizing t with
  | nil => exact ⟨[], rfl⟩
  | cons c cs ih =>
    obtain ⟨is, h⟩ := ih (plug c t)
    refine ⟨is ++ [c.before.length], ?_⟩
    have e : (Zipper.mk t (c :: cs)).top = (Zipper.mk (plug c t) cs).top := rfl
    rw [e, followAt_append, h]
    simp [followAt, downAt, plug, Tree.children, Tree.value]

theorem s8_pos : S8_pos.{u, v, w} := by
  intro N A B f z
  refine ⟨fun is => ?_, reach_pos z⟩
  simp only [top_extend, followAt_extend, Option.map_map]
  congr 1; funext y; exact extract_extend f y

/-! The comonad laws. -/

mutual
theorem extendTree_extract (cs : List (Crumb N A)) :
    (t : Tree N A) → extendTree extract cs t = t
  | .node a ks => by
    simp only [extendTree, extendKids_extract cs a [] ks []]; rfl
theorem extendKids_extract (cs : List (Crumb N A)) (a : A) (pre : List (N × Tree N A)) :
    (ks post : List (N × Tree N A)) → extendKids extract cs a pre ks post = ks
  | [], _ => rfl
  | (n, t) :: ks, post => by
    simp only [extendKids, extendTree_extract _ t,
      extendKids_extract cs a (pre ++ [(n, t)]) ks post]
end

theorem extend_extract (z : Zipper N A) : extend extract z = z := by
  obtain ⟨t, cs⟩ := z
  simp only [extend, extendTree_extract, Zipper.mk.injEq, true_and]
  induction cs generalizing t with
  | nil => rfl
  | cons c cs ih =>
    simp only [extendCrumbs, extendKids_extract, ih]; rfl

mutual
theorem extendTree_comp (f : Zipper N A → B) (g : Zipper N B → C) (cs : List (Crumb N A)) :
    (t : Tree N A) →
      extendTree g (extendCrumbs f t cs) (extendTree f cs t) = extendTree (g ∘ extend f) cs t
  | .node a ks => by
    have h := extendKids_comp f g cs a [] ks []
    simp only [List.nil_append, List.append_nil, extendKids] at h
    simp only [extendTree, h]
    simp only [Function.comp, extend, extendTree]
theorem extendKids_comp (f : Zipper N A → B) (g : Zipper N B → C) (cs : List (Crumb N A))
    (a : A) (pre : List (N × Tree N A)) :
    (ks post : List (N × Tree N A)) →
      extendKids g (extendCrumbs f (.node a (pre ++ ks ++ post)) cs)
        (f ⟨.node a (pre ++ ks ++ post), cs⟩)
        (extendKids f cs a [] pre (ks ++ post)) (extendKids f cs a pre ks post)
        (extendKids f cs a (pre ++ ks) post []) =
      extendKids (g ∘ extend f) cs a pre ks post
  | [], _ => rfl
  | (n, t) :: ks, post => by
    have h1 := extendTree_comp f g (⟨n, a, pre, ks ++ post⟩ :: cs) t
    have h2 := extendKids_comp f g cs a (pre ++ [(n, t)]) ks post
    have e1 := extendKids_append f cs a (pre ++ [(n, t)]) ks post []
    have e2 := extendKids_append f cs a [] pre [(n, t)] (ks ++ post)
    simp only [List.append_nil, List.nil_append, List.append_assoc, List.cons_append,
      extendKids] at e1 e2 h2
    simp only [extendCrumbs, plug, e1] at h1
    rw [e2] at h2
    simp only [extendKids, List.append_assoc, List.cons_append, h1, h2]
end

theorem extend_comp (f : Zipper N A → B) (g : Zipper N B → C) (z : Zipper N A) :
    extend g (extend f z) = extend (g ∘ extend f) z := by
  obtain ⟨t, cs⟩ := z
  simp only [extend, extendTree_comp, Zipper.mk.injEq, true_and]
  induction cs generalizing t with
  | nil => rfl
  | cons c cs ih =>
    have h1 := extendKids_comp f g cs c.value [] c.before ((c.name, t) :: c.after)
    have h2 := extendKids_comp f g cs c.value (c.before ++ [(c.name, t)]) c.after []
    have e := extendKids_append f cs c.value [] c.before [(c.name, t)] c.after
    simp only [List.append_nil, List.nil_append, List.append_assoc, List.cons_append,
      extendKids] at h1 h2 e
    rw [e] at h2
    have i := ih (plug c t)
    have p := extendTree_plug f c cs t
    simp only [extendCrumbs]
    rw [← p, i]
    simp only [plug, h1, h2, Function.comp, extend]

mutual
theorem map_eq_extendTree (h : A → B) (cs : List (Crumb N A)) :
    (t : Tree N A) → extendTree (h ∘ extract) cs t = t.map h
  | .node a ks => by
    simp only [extendTree, Tree.map, map_eq_extendKids h cs a [] ks []]; rfl
theorem map_eq_extendKids (h : A → B) (cs : List (Crumb N A)) (a : A)
    (pre : List (N × Tree N A)) :
    (ks post : List (N × Tree N A)) →
      extendKids (h ∘ extract) cs a pre ks post = mapKids h ks
  | [], _ => rfl
  | (n, t) :: ks, post => by
    simp only [extendKids, mapKids, map_eq_extendTree h _ t,
      map_eq_extendKids h cs a (pre ++ [(n, t)]) ks post]
end

theorem map_eq_extend (h : A → B) (z : Zipper N A) :
    Zipper.map h z = extend (h ∘ extract) z := by
  obtain ⟨t, cs⟩ := z
  simp only [Zipper.map, extend, map_eq_extendTree, Zipper.mk.injEq, true_and]
  induction cs generalizing t with
  | nil => rfl
  | cons c cs ih =>
    simp only [List.map_cons, extendCrumbs, map_eq_extendKids, ih (plug c t)]; rfl

theorem s9 : S9.{u, v, w} := fun _ _ _ _ f g h z =>
  ⟨extend_extract z, extract_extend f z, extend_comp f g z, map_eq_extend h z⟩

theorem s10 : S10.{u, v} := fun _ _ _ _ _ => ⟨rfl, rfl, rfl⟩

end Hodos

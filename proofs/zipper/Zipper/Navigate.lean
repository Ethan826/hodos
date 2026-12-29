import Zipper.Moves

/-! S7 and S7b: one canonical normal form between two places of a tree. -/

namespace Hodos
open Zipper

universe u v
variable {N : Type u} {A : Type v}

theorem findChild_mem {T : Type v} [DecidableEq N] {n : N} {ks : List (N × T)}
    (h : n ∈ names ks) : ∃ r, findChild n ks = some r := by
  induction ks with
  | nil => simp [names] at h
  | cons p ks ih =>
    obtain ⟨m, t⟩ := p
    by_cases e : m = n
    · exact ⟨([], t, ks), by simp [findChild, e]⟩
    · simp only [names, List.map_cons, List.mem_cons] at h
      obtain ⟨r, hr⟩ := ih (h.resolve_left fun e' => e e'.symm)
      exact ⟨_, by simp only [findChild, e, ite_false, hr, Option.map_some]; rfl⟩

/-- On the way from the root to the focus, each name is the first of its kind. -/
def Fresh (z : Zipper N A) : Prop := ∀ c ∈ z.crumbs, c.name ∉ names c.before

theorem fresh_of_wf {z : Zipper N A} (h : z.WF) : Fresh z := by
  obtain ⟨t, cs⟩ := z
  induction cs generalizing t with
  | nil => intro c hc; cases hc
  | cons c cs ih =>
    intro d hd
    cases hd with
    | head => exact (wf_of_plug (wf_of_rebuild (t := plug c t) (cs := cs) h)).2
    | tail _ hd => exact ih (plug c t) h d hd

/-- The path of a place leads to it from the root. -/
theorem focusAt_path [DecidableEq N] {z : Zipper N A} (h : Fresh z) :
    focusAt z.path z = some z := by
  obtain ⟨t, cs⟩ := z
  induction cs generalizing t with
  | nil => rfl
  | cons c cs ih =>
    have i := ih (plug c t) fun d hd => h d (List.mem_cons_of_mem _ hd)
    simp only [focusAt, top, root, rebuild, path, List.map_cons, List.reverse_cons] at i ⊢
    rw [follow_append, i]
    simp only [Option.bind_some, follow, down_plug c t cs (h c List.mem_cons_self)]

theorem follow_path [DecidableEq N] {xs : List N} {z y : Zipper N A}
    (h : follow xs z = some y) : y.path = z.path ++ xs := by
  induction xs generalizing z with
  | nil => simp only [follow, Option.some.injEq] at h; simp [h]
  | cons x xs ih =>
    simp only [follow, Option.bind_eq_some_iff] at h
    obtain ⟨w, h1, h2⟩ := h
    rw [ih h2, (s4 N A z w).1 x h1, List.append_assoc]; rfl

theorem ups_spec {k : Nat} {z y : Zipper N A} (h : ups k z = some y) :
    k ≤ z.crumbs.length ∧ y.crumbs = z.crumbs.drop k ∧ y.root = z.root := by
  induction k generalizing z with
  | zero => simp only [ups, Option.some.injEq] at h; simp [h]
  | succ k ih =>
    simp only [ups, Option.bind_eq_some_iff] at h
    obtain ⟨w, h1, h2⟩ := h
    obtain ⟨i1, i2, i3⟩ := ih h2
    have r := up_root h1
    obtain ⟨t, cs⟩ := z
    cases cs with
    | nil => simp [up] at h1
    | cons c cs =>
      simp only [up, Option.some.injEq] at h1
      subst h1
      exact ⟨by simpa using i1, by simpa using i2, by rw [i3, r]⟩

theorem ups_ok {k : Nat} {z : Zipper N A} (h : k ≤ z.crumbs.length) :
    ∃ y, ups k z = some y := by
  induction k generalizing z with
  | zero => exact ⟨z, rfl⟩
  | succ k ih =>
    obtain ⟨t, cs⟩ := z
    cases cs with
    | nil => simp at h
    | cons c cs =>
      obtain ⟨y, hy⟩ := ih (z := ⟨plug c t, cs⟩) (by simpa using h)
      exact ⟨y, by simp only [ups, up, Option.bind_some, hy]⟩

/-- Two lists do not begin with the same name. -/
def Apart (u v : List N) : Prop := ∀ n, u.head? = some n → v.head? ≠ some n

theorem split_common [DecidableEq N] (p q : List N) :
    ∃ r u v, p = r ++ u ∧ q = r ++ v ∧ Apart u v := by
  induction p generalizing q with
  | nil => exact ⟨[], [], q, rfl, rfl, by simp [Apart]⟩
  | cons a p ih =>
    cases q with
    | nil => exact ⟨[], a :: p, [], rfl, rfl, by simp [Apart]⟩
    | cons b q =>
      by_cases e : a = b
      · subst e
        obtain ⟨r, u, v, rfl, rfl, h⟩ := ih q
        exact ⟨a :: r, u, v, rfl, rfl, h⟩
      · refine ⟨[], a :: p, b :: q, rfl, rfl, ?_⟩
        intro n h1 h2
        simp only [List.head?_cons, Option.some.injEq] at h1 h2
        exact e (h1.trans h2.symm)

theorem split_unique {r r' u u' v v' : List N} (hu : r ++ u = r' ++ u') (hv : r ++ v = r' ++ v')
    (h : Apart u v) (h' : Apart u' v') : r = r' := by
  induction r generalizing r' with
  | nil =>
    cases r' with
    | nil => rfl
    | cons a r' =>
      simp only [List.nil_append, List.cons_append] at hu hv
      subst hu hv
      exact absurd rfl (h a rfl)
  | cons a r ih =>
    cases r' with
    | nil =>
      simp only [List.nil_append, List.cons_append] at hu hv
      subst hu hv
      exact absurd rfl (h' a rfl)
    | cons b r' =>
      simp only [List.cons_append, List.cons.injEq] at hu hv
      rw [hu.1, ih hu.2 hv.2]

theorem path_length (z : Zipper N A) : z.path.length = z.crumbs.length := by simp [path]

/-- `Canonical`, in terms of the path that the ups leave. -/
theorem canonical_apart {k : Nat} {xs : List N} {z : Zipper N A} (hk : k ≤ z.crumbs.length) :
    (Nav.mk k xs).Canonical z ↔ Apart (z.path.drop (z.path.length - k)) xs := by
  have e : ∀ j, k = j + 1 →
      (z.path.drop (z.path.length - k)).head? = (z.crumbs[j]?).map Crumb.name := by
    intro j hj
    rw [List.head?_drop, path_length, path, List.getElem?_reverse (by simp; omega),
      List.length_map, List.getElem?_map]
    congr 2; omega
  constructor
  · intro h n hu hx
    cases k with
    | zero => simp at hu
    | succ j => exact h j n rfl hx ((e j rfl).symm.trans hu)
  · intro h j n hj hx hc
    simp only at hj hx
    exact h n ((e j hj).trans hc) hx

theorem go_path [DecidableEq N] {k : Nat} {xs : List N} {z y : Zipper N A}
    (h : go ⟨k, xs⟩ z = some y) :
    k ≤ z.crumbs.length ∧ y.path = z.path.take (z.path.length - k) ++ xs := by
  simp only [go, Option.bind_eq_some_iff] at h
  obtain ⟨w, h1, h2⟩ := h
  obtain ⟨i1, i2, -⟩ := ups_spec h1
  refine ⟨i1, ?_⟩
  rw [follow_path h2, path, i2, path, List.map_drop, List.reverse_drop]
  simp

theorem s7 : S7.{u, v} := by
  intro N A _ z y wz wy hr
  obtain ⟨r, u, v, hz, hy, hap⟩ := split_common z.path y.path
  have hlen : z.crumbs.length = r.length + u.length := by
    rw [← path_length, hz, List.length_append]
  obtain ⟨w, hw⟩ := ups_ok (k := u.length) (z := z) (by omega)
  obtain ⟨-, wc, wr⟩ := ups_spec hw
  have wp : w.path = r := by
    have e : w.path = z.path.take (z.path.length - u.length) := by
      rw [path, wc, path, List.map_drop, List.reverse_drop]; simp
    rw [e, hz]; simp
  have ww : w.WF := by rw [Zipper.WF, wr]; exact wz
  have goes : go ⟨u.length, v⟩ z = some y := by
    have h1 := focusAt_path (fresh_of_wf wy)
    have h2 := focusAt_path (fresh_of_wf ww)
    have e : y.top = w.top := by rw [top, top, wr, hr]
    rw [focusAt, hy, follow_append, e] at h1
    rw [focusAt, wp] at h2
    rw [h2, Option.bind_some] at h1
    simp only [go, hw, Option.bind_some, h1]
  refine ⟨⟨u.length, v⟩, ⟨?_, goes⟩, ?_⟩
  · rw [canonical_apart (by omega), hz]
    simpa using hap
  · rintro ⟨k, xs⟩ ⟨hc, hg⟩
    obtain ⟨hk, hp⟩ := go_path hg
    rw [canonical_apart hk] at hc
    have hz' := (List.take_append_drop (z.path.length - k) z.path).symm
    have er := split_unique (hz.symm.trans hz') (hy.symm.trans hp) hap hc
    have eu : u.length = k := by
      have := congrArg List.length er
      rw [List.length_take, path_length] at this
      omega
    have ev : v = xs := by
      have := hy.symm.trans hp
      rw [← er] at this
      exact List.append_cancel_left this
    rw [eu, ev]

theorem reduceFrom_canonical [DecidableEq N] (z : Zipper N A) (k : Nat) (xs : List N) :
    (reduceFrom z k xs).Canonical z := by
  induction xs generalizing k with
  | nil => cases k <;> simp [reduceFrom, Nav.Canonical]
  | cons x xs ih =>
    cases k with
    | zero => simp [reduceFrom, Nav.Canonical]
    | succ k =>
      by_cases h : (z.crumbs[k]?).map Crumb.name = some x
      · simp only [reduceFrom, h, ite_true]; exact ih k
      · simp only [reduceFrom, h, ite_false]
        intro j n hj hx
        simp only [Nat.add_right_cancel_iff, List.head?_cons, Option.some.injEq] at hj hx
        subst hj hx
        exact h

/-- One step of `reduce`: an `up`, and then the name that it left, go nowhere. -/
theorem go_cancel [DecidableEq N] {k : Nat} {x : N} {xs : List N} {z y : Zipper N A}
    (wf : z.WF) (hx : (z.crumbs[k]?).map Crumb.name = some x)
    (h : go ⟨k + 1, x :: xs⟩ z = some y) : go ⟨k, xs⟩ z = some y := by
  simp only [go, ups_add, Option.bind_eq_some_iff] at h ⊢
  obtain ⟨w, ⟨w', h1, h2⟩, h3⟩ := h
  refine ⟨w', h1, ?_⟩
  obtain ⟨-, hc, hr⟩ := ups_spec h1
  obtain ⟨t, cs⟩ := w'
  simp only at hc
  have wf' : (Zipper.mk t cs).WF := by rw [Zipper.WF, hr]; exact wf
  cases cs with
  | nil => simp [ups, up] at h2
  | cons c cs =>
    have hn : c.name = x := by
      have : z.crumbs[k]? = some c := by rw [← List.head?_drop, ← hc]; rfl
      simpa [this] using hx
    simp only [ups, up, Option.bind_some, Option.some.injEq] at h2
    subst h2 hn
    simpa only [follow, down_plug c t cs (fresh_of_wf wf' c List.mem_cons_self),
      Option.bind_some] using h3

theorem reduceFrom_go [DecidableEq N] {k : Nat} {xs : List N} {z y : Zipper N A} (wf : z.WF)
    (h : go ⟨k, xs⟩ z = some y) : go (reduceFrom z k xs) z = some y := by
  induction xs generalizing k with
  | nil => cases k <;> simpa only [reduceFrom] using h
  | cons x xs ih =>
    cases k with
    | zero => simpa only [reduceFrom] using h
    | succ k =>
      by_cases hx : (z.crumbs[k]?).map Crumb.name = some x
      · simp only [reduceFrom, hx, ite_true]; exact ih (go_cancel wf hx h)
      · simpa only [reduceFrom, hx, ite_false] using h

theorem s7b : S7b.{u, v} := fun _ _ _ a z _ wf h =>
  ⟨reduceFrom_canonical z a.ups a.names, reduceFrom_go wf h⟩

theorem go_root [DecidableEq N] {a : Nav N} {z y : Zipper N A} (h : go a z = some y) :
    y.root = z.root := by
  simp only [go, Option.bind_eq_some_iff] at h
  obtain ⟨w, h1, h2⟩ := h
  rw [← (ups_spec h1).2.2, (ups_spec (ups_follow h2)).2.2]

theorem canonical_unique [DecidableEq N] {a b : Nav N} {z y : Zipper N A} (wf : z.WF)
    (ha : a.Canonical z ∧ go a z = some y) (hb : b.Canonical z ∧ go b z = some y) : a = b := by
  have hr := go_root ha.2
  obtain ⟨c, -, hc⟩ := s7 N A z y wf (by rw [Zipper.WF, hr]; exact wf) hr.symm
  rw [hc a ha, hc b hb]

theorem s7b_comp : S7b_comp.{u, v} := fun N A _ a b _ z y x wf ha hb hc hg =>
  canonical_unique wf (s7b N A (a.mul b) z x wf (s6b N A a b z y x ha hb)) ⟨hc, hg⟩

theorem s7b_assoc : S7b_assoc.{u, v} := by
  intro N A _ a b c z y x w wf ha hb hc
  have wy : y.WF := by rw [Zipper.WF, go_root ha]; exact wf
  have h1 := (s7b N A _ z x wf (s6b N A a b z y x ha hb)).2
  have h2 := (s7b N A _ y w wy (s6b N A b c y x w hb hc)).2
  exact canonical_unique wf (s7b N A _ z w wf (s6b N A _ c z x w h1 hc))
    (s7b N A _ z w wf (s6b N A a _ z y w ha h2))

end Hodos

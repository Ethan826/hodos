import Zipper.ListCodeStatements

/-! S24 and S25: the doubling of `unfold`, and `traverseResults`, which uses it. -/

namespace Hodos.ListCode

universe u v w

/-! ## The doubling is the loop -/

section Pure
variable {A : Type u} {B : Type v} (step : B → Option (A × B))

theorem doubled_succ (k : Nat) : doubled (k + 1) step = twice (doubled k step) := by
  simp only [doubled, List.replicate_succ', List.foldl_append, List.foldl_cons, List.foldl_nil]

/-- `m` steps and then `n` steps, if the first `m` do not meet the end. -/
theorem loop_add (m n : Nat) (state : B) : loop step (m + n) state =
    match (loop step m state).next with
    | none => loop step m state
    | some middle => ⟨(loop step m state).items ++ (loop step n middle).items,
        (loop step n middle).next⟩ := by
  induction m generalizing state with
  | zero => simp only [Nat.zero_add, loop, List.nil_append]
  | succ m ih =>
    rw [Nat.add_right_comm]
    simp only [loop]
    cases step state with
    | none => rfl
    | some made =>
      obtain ⟨item, next⟩ := made
      simp only [ih next]
      cases h : (loop step m next).next <;> simp only [h, List.cons_append]

theorem doubled_eq (k : Nat) (state : B) : doubled k step state = loop step (2 ^ k) state := by
  induction k generalizing state with
  | zero =>
    simp only [doubled, List.replicate_zero, List.foldl_nil, once, Nat.pow_zero, loop]
  | succ k ih =>
    rw [doubled_succ, Nat.pow_succ, Nat.mul_two, loop_add]
    simp only [twice, ih]
    rfl

/-- After the end, more steps change nothing. -/
theorem loop_stopped {n : Nat} {state : B} (h : (loop step n state).next = none) (more : Nat) :
    loop step (n + more) state = loop step n state := by
  rw [loop_add, h]

variable {step}

theorem loop_gives {state : B} {items : List A} (h : Gives step state items) (n : Nat) :
    (loop step n state).items = items.take n := by
  induction h generalizing n with
  | stop h => cases n <;> simp only [loop, h, List.take_nil]
  | more h _ ih => cases n <;> simp only [loop, h, ih, List.take_zero, List.take_succ_cons]

theorem unfold_gives {k : Nat} {state : B} {items : List A} (h : Gives step state items)
    (len : items.length ≤ 2 ^ k) : unfold k step state = items := by
  rw [unfold, doubled_eq, loop_gives h, List.take_of_length_le len]

end Pure

theorem s24 : S24.{u, v} := by
  intro A B step k state
  refine ⟨doubled_eq step k state, fun n hn stopped => ?_⟩
  obtain ⟨more, e⟩ := Nat.exists_eq_add_of_le hn
  rw [unfold, doubled_eq, e, loop_stopped step stopped]

theorem s24_all : S24_all.{u, v} := fun _ _ step k state items h =>
  ⟨by rw [unfold, doubled_eq, loop_gives h], unfold_gives h⟩

section Monadic
variable {A : Type (max u v)} {B : Type v} {m : Type (max u v) → Type w} [Monad m]

theorem doubledM_succ (step : B → m (Option (A × B))) (k : Nat) :
    doubledM.{u, v, w} (k + 1) step = twiceM.{u, v, w} (doubledM.{u, v, w} k step) := by
  simp only [doubledM, List.replicate_succ', List.foldl_append, List.foldl_cons, List.foldl_nil]

variable [LawfulMonad m] (step : B → m (Option (A × B)))

theorem loopM_add (i n : Nat) (state : B) : loopM.{u, v, w} step (i + n) state =
    (loopM.{u, v, w} step i state >>= fun first =>
      match first.next with
      | none => pure first
      | some middle => loopM.{u, v, w} step n middle >>= fun second =>
          pure ⟨first.items ++ second.items, second.next⟩) := by
  induction i generalizing state with
  | zero =>
    simp only [Nat.zero_add, loopM, pure_bind, List.nil_append]
    exact (bind_pure _).symm
  | succ i ih =>
    rw [Nat.add_right_comm]
    simp only [loopM, bind_assoc]
    congr 1
    funext made
    cases made with
    | none => simp only [pure_bind]
    | some made =>
      obtain ⟨item, next⟩ := made
      simp only [ih next, bind_assoc, pure_bind]
      congr 1
      funext first
      cases h : first.next <;> simp only [h, pure_bind, bind_assoc, List.cons_append]

theorem doubledM_eq (k : Nat) (state : B) :
    doubledM.{u, v, w} k step state = loopM.{u, v, w} step (2 ^ k) state := by
  induction k generalizing state with
  | zero =>
    simp only [doubledM, List.replicate_zero, List.foldl_nil, onceM, Nat.pow_zero, loopM,
      pure_bind]
  | succ k ih =>
    rw [doubledM_succ, Nat.pow_succ, Nat.mul_two, loopM_add]
    simp only [twiceM, ih]
    rfl

/--
Where `good` holds, a step has no effect and gives what `pureStep` gives, and
`good` holds for the next state. Then the whole `unfold` has no effect.
-/
theorem unfoldM_pure (pureStep : B → Option (A × B)) (good : B → Prop)
    (same : ∀ state, good state → step state = pure (pureStep state))
    (next : ∀ state item after, good state → pureStep state = some (item, after) → good after)
    (k : Nat) (state : B) (h : good state) :
    unfoldM.{u, v, w} k step state = pure (unfold k pureStep state) := by
  have run : ∀ n state, good state →
      loopM.{u, v, w} step n state = pure (loop pureStep n state) := by
    intro n
    induction n with
    | zero => intro state _; rfl
    | succ n ih =>
      intro state h
      simp only [loopM, loop, same state h, pure_bind]
      cases e : pureStep state with
      | none => rfl
      | some made =>
        obtain ⟨item, after⟩ := made
        simp only [ih after (next state item after h e), pure_bind]
  simp only [unfoldM, doubledM_eq, run _ state h, pure_bind, unfold, doubled_eq]

end Monadic

theorem s24_effects : S24_effects.{u, v, w} := fun _ _ _ _ _ step k state =>
  doubledM_eq step k state

/-! ## `all`, on a list whose failure can only be the last item -/

section Results
variable {A : Type v} {B E : Type u}

theorem all_nil : all ([] : List (Except E B)) = .ok [] := rfl

theorem all_error (e : E) (results : List (Except E B)) :
    all (.error e :: results) = .error e := rfl

theorem all_ok (b : B) (results : List (Except E B)) :
    all (.ok b :: results) = (all results).map (b :: ·) := by
  simp only [all, List.map_cons, failureOf, List.findSome?_cons, id, List.filterMap_cons, successOf]
  cases (results.map failureOf).findSome? id <;> rfl

variable {m : Type u → Type w} [Monad m] [LawfulMonad m]

/-- The traversal in `ExceptT E m`: the others are traversed only after a success. -/
theorem traverse_run_cons (step : A → m (Except E B)) (a : A) (as : List A) :
    (traverseList (F := ExceptT E m) (fun a => ExceptT.mk (step a)) (a :: as)).run =
      (step a >>= fun result =>
        match result with
        | .ok b => (Except.map (b :: ·)) <$>
            (traverseList (F := ExceptT E m) (fun a => ExceptT.mk (step a)) as).run
        | .error e => pure (.error e)) := by
  simp only [traverseList, seq_eq_bind_map, ExceptT.run_bind, ExceptT.run_map, ExceptT.run_mk,
    bind_map_left]
  congr 1
  funext result
  cases result <;> rfl

/-- After a failure, no step is called. -/
theorem loop_failed (step : A → m (Except E B)) (items : List A) (n position : Nat) :
    ∃ next, loopM.{u, 0, w} (takeNext step items) n ⟨position, true⟩ = pure ⟨[], next⟩ := by
  cases n with
  | zero => exact ⟨_, rfl⟩
  | succ n => exact ⟨none, by simp only [loopM, takeNext, true_or, dite_true, pure_bind]⟩

/-- From an item on, `n` steps of the code are the traversal of the next `n` items. -/
theorem loop_takeNext (step : A → m (Except E B)) (items : List A) (n position : Nat) :
    (loopM.{u, 0, w} (takeNext step items) n ⟨position, false⟩ >>= fun run => pure (all run.items)) =
      (traverseList (F := ExceptT E m) (fun a => ExceptT.mk (step a))
        ((items.drop position).take n)).run := by
  induction n generalizing position with
  | zero => simp only [loopM, pure_bind, List.take_zero, traverseList, all_nil]; rfl
  | succ n ih =>
    by_cases h : position < items.length
    · rw [List.drop_eq_getElem_cons h, List.take_succ_cons]
      have cond : ¬ (False ∨ items.length ≤ position) := by simpa using h
      simp only [loopM, takeNext, Bool.false_eq_true, cond, dite_false, bind_assoc, pure_bind]
      rw [traverse_run_cons]
      congr 1
      funext result
      cases result with
      | ok b =>
        simp only [withNext, failureOf, Option.isSome_none, all_ok, ← ih (position + 1),
          map_bind, map_pure]
      | error e =>
        obtain ⟨next, stopped⟩ := loop_failed step items n (position + 1)
        simp only [withNext, failureOf, Option.isSome_some, all_error, stopped, pure_bind]
    · have cond : items.length ≤ position := by omega
      simp only [loopM, takeNext, Bool.false_eq_true, cond, or_true, dite_true, pure_bind,
        List.drop_eq_nil_of_le cond, List.take_nil, traverseList, all_nil]
      rfl

theorem traverseResultsM_eq (k : Nat) (step : A → m (Except E B)) (items : List A) :
    traverseResultsM k step items = (traverseList (F := ExceptT E m)
      (fun a => ExceptT.mk (step a)) (items.take (2 ^ k))).run := by
  have h := loop_takeNext step items (2 ^ k) 0
  rw [List.drop_zero] at h
  simp only [traverseResultsM, unfoldM, doubledM_eq, bind_assoc, pure_bind, h]

/-- Without effects, that is the traversal in `Except`. -/
theorem traverse_run_id (step : A → Except E B) (items : List A) :
    (traverseList (F := ExceptT E Id) (fun a => ExceptT.mk (pure (step a))) items).run.run =
      traverseList step items := by
  induction items with
  | nil => rfl
  | cons a as ih =>
    rw [traverse_run_cons]
    simp only [pure_bind, traverseList, ← ih]
    cases step a <;> rfl

end Results

theorem s25_exact : S25_exact.{u, v, w} := fun _ _ _ _ _ _ step items k =>
  traverseResultsM_eq k step items

theorem s25_value : S25_value.{u, v} := fun _ _ _ step items k h => by
  rw [traverseResults, traverseResultsM_eq, List.take_of_length_le h, traverse_run_id]

/-! ## The calls -/

section Called
variable {A B E : Type u}

/-- All items up to and with the first that fails. -/
def asked (step : A → Except E B) : List A → List A
  | [] => []
  | a :: as =>
    match step a with
    | .ok _ => a :: asked step as
    | .error _ => [a]

theorem traverse_logged (step : A → Except E B) (items log : List A) :
    (traverseList (F := ExceptT E (StateM (List A))) (fun a => ExceptT.mk (logged step a))
      items).run log = (traverseList step items, log ++ asked step items) := by
  induction items generalizing log with
  | nil => rw [asked, List.append_nil]; rfl
  | cons a as ih =>
    rw [traverse_run_cons]
    have next := ih (log ++ [a])
    cases h : step a with
    | ok b =>
      have e : asked step (a :: as) = a :: asked step as := by rw [asked, h]
      have e' : traverseList step (a :: as) = Except.map (b :: ·) (traverseList step as) := by
        rw [traverseList, h]; rfl
      rw [e, e', List.append_cons]
      simp only [bind, StateT.bind, logged, h, Functor.map, StateT.map] at next ⊢
      rw [next]; rfl
    | error e =>
      have e₁ : asked step (a :: as) = [a] := by rw [asked, h]
      have e₂ : traverseList step (a :: as) = .error e := by rw [traverseList, h]; rfl
      rw [e₁, e₂]
      simp only [bind, StateT.bind, logged, h]
      rfl

theorem called_eq (k : Nat) (step : A → Except E B) (items : List A) (h : items.length ≤ 2 ^ k) :
    called k step items = asked step items := by
  rw [called, traverseResultsM_eq, List.take_of_length_le h]
  exact congrArg Prod.snd (traverse_logged step items [])

theorem asked_ok (step : A → Except E B) (items : List A) (values : List B)
    (h : traverseList step items = .ok values) : asked step items = items := by
  induction items generalizing values with
  | nil => rfl
  | cons a as ih =>
    simp only [traverseList] at h
    rw [asked]
    cases e : step a with
    | error e' => rw [e] at h; cases h
    | ok b =>
      rw [e] at h
      cases e' : traverseList step as with
      | error _ => rw [e'] at h; cases h
      | ok bs => simp only [ih bs e']

theorem asked_error (step : A → Except E B) (items : List A) (e : E)
    (h : traverseList step items = .error e) : ∃ before item after,
      items = before ++ item :: after ∧ (∀ a ∈ before, ∃ b, step a = .ok b) ∧
      step item = .error e ∧ asked step items = before ++ [item] := by
  induction items with
  | nil => cases h
  | cons a as ih =>
    simp only [traverseList] at h
    rw [asked]
    cases e' : step a with
    | error _ =>
      rw [e'] at h; cases h
      exact ⟨[], a, as, rfl, fun _ h => (List.not_mem_nil h).elim, e', rfl⟩
    | ok b =>
      rw [e'] at h
      cases e'' : traverseList step as with
      | ok _ => rw [e''] at h; cases h
      | error _ =>
        rw [e''] at h; cases h
        obtain ⟨before, item, after, h1, h2, h3, h4⟩ := ih e''
        refine ⟨a :: before, item, after, by rw [h1]; rfl, fun x hx => ?_, h3, by rw [h4]; rfl⟩
        rcases List.mem_cons.1 hx with rfl | hx
        · exact ⟨b, e'⟩
        · exact h2 x hx

end Called

theorem s25_called : S25_called.{u} := by
  intro A B E step items k h
  rw [s25_value A B E step items k h, called_eq k step items h]
  exact ⟨asked_ok step items, asked_error step items⟩

theorem s25 : S25.{u, v} := ⟨s25_value, s25_called⟩

end Hodos.ListCode

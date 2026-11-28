/-!
スワイプの定義です。`src/framework/swipe.ts` と同じ 8px と 80px を、すべての整数について証明します。
-/

def armDistance : Int := 8

def swipeDeleteDistance : Int := 80

def swipeOffset (originX clientX : Int) : Int :=
  let dx := clientX - originX
  if dx > -armDistance then 0 else dx

def swipeReachesDelete (originX clientX : Int) : Bool :=
  decide (originX - clientX ≥ swipeDeleteDistance)

theorem swipeOffset_short (originX clientX : Int) (h : clientX - originX > -armDistance) :
    swipeOffset originX clientX = 0 := by
  simp [swipeOffset, h]

theorem swipeOffset_tracking (originX clientX : Int) (h : clientX - originX ≤ -armDistance) :
    swipeOffset originX clientX = clientX - originX := by
  have hnot : ¬ clientX - originX > -armDistance := by omega
  simp [swipeOffset, hnot]

theorem swipeReachesDelete_ge (originX clientX : Int) (h : originX - clientX ≥ swipeDeleteDistance) :
    swipeReachesDelete originX clientX = true := by
  simp [swipeReachesDelete, h]

theorem swipeReachesDelete_lt (originX clientX : Int) (h : originX - clientX < swipeDeleteDistance) :
    swipeReachesDelete originX clientX = false := by
  have hnot : ¬ originX - clientX ≥ swipeDeleteDistance := by omega
  simp [swipeReachesDelete, hnot]

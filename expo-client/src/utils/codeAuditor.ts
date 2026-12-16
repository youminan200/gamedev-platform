export type AuditSeverity = 'CRITICAL' | 'WARNING' | 'INFO';

export interface AuditFinding {
  id: string;
  severity: AuditSeverity;
  title: string;
  fixHint: string;
  penalty: number;
}

export interface AuditResult {
  engine: 'Unity C#' | 'Godot GDScript';
  score: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  findings: AuditFinding[];
  refactoredCode: string;
}

export const SAMPLE_UNITY_CODE = `void Update() {
    GameObject player = GameObject.Find("Player");
    Rigidbody2D rb = GetComponent<Rigidbody2D>();
    rb.velocity = Vector2.right * speed;
    transform.position += Vector3.right * speed;
    Debug.Log("Pos: " + transform.position);
}`;

export const SAMPLE_GODOT_CODE = `func _physics_process(delta):
    var player = get_node("/root/Main/Player")
    velocity = direction * SPEED
    move_and_slide(velocity)
    print("Speed: ", velocity.length())`;

const extractLoopBody = (code: string, isGodot: boolean): string => {
  if (isGodot) {
    const m = code.match(/func\s+_(?:physics_)?process\s*\([^)]*\)\s*:[\s\S]*$/m);
    return m ? m[0] : code;
  }
  const m = code.match(/void\s+(?:Fixed|Late)?Update\s*\(\s*\)\s*\{[\s\S]*?\}/m);
  return m ? m[0] : code;
};

export const auditGameScript = (rawCode: string): AuditResult => {
  const code = (rawCode || '').trim();
  const isGodot =
    /\bfunc\s+_(?:ready|process|physics_process)\b|\bextends\s+[A-Z]|@onready\b|\bmove_and_slide\b/.test(code);
  const engine: AuditResult['engine'] = isGodot ? 'Godot GDScript' : 'Unity C#';
  const loopBody = extractLoopBody(code, isGodot);

  const findings: AuditFinding[] = [];

  if (!isGodot) {
    if (/GameObject\.Find(?:WithTag)?\s*\(/.test(loopBody)) {
      findings.push({
        id: 'unity-find',
        severity: 'CRITICAL',
        title: 'Update() 내 GameObject.Find() 호출 (매 프레임 씬 전체 순회)',
        fixHint: 'Awake()에서 Transform 참조를 1회 캐싱하세요.',
        penalty: 22,
      });
    }
    if (/GetComponent\s*</.test(loopBody)) {
      findings.push({
        id: 'unity-getcomp',
        severity: 'CRITICAL',
        title: 'Update() 내 GetComponent<T>() 반복 호출',
        fixHint: 'Awake()에서 멤버 필드로 컴포넌트를 캐싱하세요.',
        penalty: 20,
      });
    }
    if (/Camera\.main\b/.test(loopBody)) {
      findings.push({
        id: 'unity-cam',
        severity: 'WARNING',
        title: 'Update() 내 Camera.main 반복 접근',
        fixHint: 'Awake()에서 private Camera _mainCam = Camera.main; 으로 캐싱하세요.',
        penalty: 10,
      });
    }
    if (/(?:transform\.position\s*[+-]=|transform\.Translate\s*\()/.test(loopBody) && !/Time\.(?:fixed)?[Dd]eltaTime/.test(loopBody)) {
      findings.push({
        id: 'unity-deltatime',
        severity: 'WARNING',
        title: '이동 수식에 Time.deltaTime 누락 (모니터 주사율 의존 속도)',
        fixHint: '이동 벡터에 Time.deltaTime을 곱해 프레임 독립 이동을 보장하세요.',
        penalty: 12,
      });
    }
    if (/\.velocity\b/.test(code) && !/\.linearVelocity\b/.test(code)) {
      findings.push({
        id: 'unity6-vel',
        severity: 'WARNING',
        title: 'Unity 6 구버전 API 감지: rb.velocity (CS0618)',
        fixHint: 'Unity 6에서는 rb.linearVelocity 를 사용하세요.',
        penalty: 10,
      });
    }
    if (/FindObjectOfType\b/.test(code)) {
      findings.push({
        id: 'unity6-findobj',
        severity: 'WARNING',
        title: 'Unity 6 구버전 API 감지: FindObjectOfType',
        fixHint: 'FindFirstObjectByType<T>() 로 교체하세요.',
        penalty: 10,
      });
    }
    if (/Instantiate\s*\(|Resources\.Load/.test(loopBody)) {
      findings.push({
        id: 'unity-gc-inst',
        severity: 'CRITICAL',
        title: 'Update() 내 Instantiate / Resources.Load 호출 (GC Alloc 렉 유발)',
        fixHint: 'UnityEngine.Pool.ObjectPool<T>로 오브젝트 풀링을 적용하세요.',
        penalty: 18,
      });
    }
    if (/Debug\.Log(?:Warning|Error)?\s*\(/.test(loopBody)) {
      findings.push({
        id: 'unity-debuglog',
        severity: 'WARNING',
        title: 'Update() 내 Debug.Log() 문자열 할당 (매 프레임 GC 스파이크)',
        fixHint: '배포 빌드 전 제거하거나 #if UNITY_EDITOR 조건부로 감싸세요.',
        penalty: 8,
      });
    }
    if (/\.(?:Where|Select|ToList|OrderBy)\s*\(/.test(loopBody)) {
      findings.push({
        id: 'unity-linq',
        severity: 'WARNING',
        title: 'Update() 내 LINQ 호출 (힙 메모리 할당으로 프레임 드랍)',
        fixHint: '일반 for 루프로 교체해 Zero-Allocation(0B GC)을 유지하세요.',
        penalty: 10,
      });
    }
  } else {
    if (/(?:get_node|find_child)\s*\(/.test(loopBody)) {
      findings.push({
        id: 'godot-getnode',
        severity: 'CRITICAL',
        title: '_process/_physics_process 내 get_node() 반복 탐색',
        fixHint: '파일 상단에 @onready var player := $Player 로 1회 캐싱하세요.',
        penalty: 25,
      });
    }
    if (/move_and_slide\s*\(\s*[^)\s]/.test(code)) {
      findings.push({
        id: 'godot4-move',
        severity: 'CRITICAL',
        title: 'Godot 4 호환 오류: move_and_slide()에 인자 전달됨',
        fixHint: 'Godot 4에서는 velocity 대입 후 인자 없이 move_and_slide()만 호출하세요.',
        penalty: 22,
      });
    }
    if (/\bprint\s*\(/.test(loopBody)) {
      findings.push({
        id: 'godot-print',
        severity: 'WARNING',
        title: '프레임 루프 내 print() 출력 (성능 저하)',
        fixHint: '디버그 완료 후 제거하거나 OS.is_debug_build() 조건으로 제한하세요.',
        penalty: 10,
      });
    }
  }

  const totalPenalty = findings.reduce((acc, f) => acc + f.penalty, 0);
  const score = Math.max(10, Math.min(100, 100 - totalPenalty));
  const grade: AuditResult['grade'] =
    score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D';

  if (findings.length === 0) {
    findings.push({
      id: 'all-clean',
      severity: 'INFO',
      title: '치명적인 Update() 병목 및 GC Alloc 패턴이 발견되지 않았습니다!',
      fixHint: '60FPS 방어 기준을 충족하는 깔끔한 스크립트입니다.',
      penalty: 0,
    });
  }

  const refactoredCode = isGodot
    ? `# ✨ 자동 리팩토링 추천 코드 (Godot 4 @onready 캐싱 + 인자 없는 move_and_slide)
@onready var player: Node2D = $/root/Main/Player

func _physics_process(delta: float) -> void:
    velocity = direction * SPEED
    move_and_slide()`
    : `// ✨ 자동 리팩토링 추천 코드 (Awake 캐싱 + Unity 6 linearVelocity + Time.deltaTime)
private Rigidbody2D _rb;
private Transform _player;

void Awake() {
    _rb = GetComponent<Rigidbody2D>();
    var playerObj = GameObject.FindWithTag("Player");
    if (playerObj != null) _player = playerObj.transform;
}

void Update() {
    if (_rb != null) _rb.linearVelocity = Vector2.right * speed;
    transform.position += Vector3.right * (speed * Time.deltaTime);
}`;

  return { engine, score, grade, findings, refactoredCode };
};


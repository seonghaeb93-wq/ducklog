// 꾸밈 설정 창: 테마, 속지, 가운데 선, 책 표지, 그림으로 저장
import { pickFile } from '../store/files';
import { FileDown, FileUp, ImageDown, ImagePlus, X } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { COVERS, CoverFill } from '../covers';
import { cutAuto, openPicture, toData } from '../decor/cutImage';
import { chooseBackup, exportBackup, hasBackupFolder, importSaved } from '../store/backup';
import { knobPicture } from '../decor/knob';
import { sheetColor } from '../ink/night';
import { assets } from '../store/assets';
import { PanelBackground } from './PanelBackground';
import type { Prefs } from '../store/backupFormat';
import { THEMES, themeFor } from '../themes';
import { sideOf, spotOf } from './BookStand';
import { ColorPicker } from './ColorPicker';

const SKINS: [Prefs['skin'], string][] = [
  ['basic', '기본'],
  ['paper', '종이'],
  ['kraft', '크라프트지'],
];

const STEADY: [Prefs['stabilize'], string][] = [
  [0, '끄기'],
  [1, '약'],
  [2, '중'],
  [3, '강'],
];

/** 대표 색상 창의 기본색 */
const THEME_BASICS = THEMES.map((option) => option.theme.accent);
/** 설정에 저장하는 색 네 칸을 색 선택창의 목록으로 */
export const slotsOf = (kept: (string | null)[], change: (next: (string | null)[]) => void) => ({
  most: 4,
  load: () => kept.filter((color): color is string => !!color),
  save: (next: string[]) => change(Array.from({ length: 4 }, (_, i) => next[i] ?? null)),
});

const SHEETS = [
  ['', '기본'],
  ['dark', '다크'],
  ['gray', '회색'],
];

const PAPERS: [Prefs['paper'], string][] = [
  ['lined', '줄'],
  ['grid', '모눈'],
  ['dot', '점'],
  ['plain', '무지'],
];

/** 켜고 끄는 항목. 묶음 이름, 그 안의 [설정 이름, 제목, 설명] */
type Toggle = 'memo' | 'lunar' | 'gutter' | 'lockOn' | 'tapUndo' | 'shapeFix' | 'lassoText' | 'lassoDecor' | 'photoFrame';
const TOGGLES: [string, [Toggle, string, string][]][] = [
  [
    '화면',
    [
      ['lunar', '음력', '달력에 음력 날짜를 함께 보여 줘요'],
      ['gutter', '가운데 선', '펼친 면 가운데에 접힌 선을 그려요'],
      ['lockOn', '페이지 잠금', '달마다 잠금 스위치를 보여 줘요'],
      ['memo', '메모 장', '12월 뒤에 메모 3장을 넣어요. 꺼도 쓴 것은 남아요'],
    ],
  ],
  [
    '필기',
    [
      ['tapUndo', '두 번 톡 쳐서 되돌리기', '펜으로 같은 자리를 두 번 톡 치면 되돌려요'],
      ['shapeFix', '글씨 보정', '긋고 잠시 멈추면 반듯하게 고쳐 줘요'],
    ],
  ],
  [
    '올가미 · 가져오기',
    [
      ['lassoText', '올가미로 글도 고르기', '올가미 안의 글상자도 함께 옮겨요'],
      ['lassoDecor', '올가미로 스티커도 고르기', '올가미 안의 스티커와 테이프도 함께 옮겨요'],
      ['photoFrame', '가져올 때 사진 틀', '교환일기에 가져온 날짜 칸에 흰 테두리를 둘러요'],
    ],
  ],
];

const TABS = [
  ['deco', '꾸미기'],
  ['detail', '세부 설정'],
  ['save', '저장 · 백업'],
] as const;

interface Props {
  prefs: Prefs;
  onChange(change: Partial<Prefs>): void;
  onSaveImage(): void;
  onError(message: string): void;
  onClose(): void;
}

export function Settings({ prefs, onChange, onSaveImage, onError, onClose }: Props) {
  const picking = useRef<HTMLInputElement | null>(null);
  useSyncExternalStore(assets.subscribe, assets.version);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('deco');
  const right = sideOf(prefs.stand) === 'right';
  const theme = themeFor(prefs.theme);
  const custom = prefs.theme.startsWith('#');

  const addCover = () => {
    picking.current = pickFile('image/*', (file) => {
      assets.add(file, 'cover').then(
        (id) => onChange({ cover: id }),
        (cause: unknown) => onError(cause instanceof Error ? cause.message : '이미지를 넣지 못했습니다.'),
      );
    });
  };
  /** 고른 사진에서 가장 큰 그림을 따서 손잡이로 쓴다. 배경을 못 가리면 사진 그대로 */
  const addKnob = () => {
    picking.current = pickFile('image/*', (file) => {
      openPicture(file).then(
        (source) => {
          const [largest = source] = cutAuto(source, 20).sort((a, b) => b.width * b.height - a.width * a.height);
          onChange({ knob: toData(largest, 96) });
        },
        () => onError('이 이미지는 읽을 수 없어요. JPG나 PNG로 바꿔서 넣어 주세요.'),
      );
    });
  };
  const covers = [...COVERS, ...assets.list('cover').map((asset) => ({ id: asset.id, name: '내 사진' }))];

  return (
    <div className="binder-shade" onClick={onClose}>
      <div className="settings" role="dialog" aria-label="꾸밈 설정" onClick={(event) => event.stopPropagation()}>
        <header>
          <strong>꾸밈 설정</strong>
          <div className="mode" role="group" aria-label="화면 밝기">
            <button aria-pressed={!prefs.dark} onClick={() => onChange({ dark: false })}>
              White
            </button>
            <button aria-pressed={prefs.dark} onClick={() => onChange({ dark: true })}>
              Dark
            </button>
          </div>
          <button className="shut" aria-label="설정 닫기" onClick={onClose}>
            <X size={18} aria-hidden />
          </button>
        </header>
        <div className="tabs" role="tablist">
          {TABS.map(([id, name]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {name}
            </button>
          ))}
        </div>
        <div className="settings-body" key={tab}>
          {tab === 'deco' && (
            <>
        <h3>대표 색상</h3>
        <div className="row">
          {THEMES.map((option) => (
            <button
              key={option.id}
              className="theme-dot"
              title={option.name}
              aria-label={`${option.name} 테마`}
              aria-pressed={!custom && option.theme === theme}
              onClick={() => onChange({ theme: option.id })}
            >
              <span style={{ background: option.theme.accent }} />
            </button>
          ))}
          <ColorPicker
            palette
            color={theme.accent}
            custom={custom}
            onColor={(color) => onChange({ theme: color })}
            basics={THEME_BASICS}
            kept={slotsOf(prefs.themeColors, (themeColors) => onChange({ themeColors }))}
          />
        </div>
        <h3>속지 색상</h3>
        <div className="row">
          {SHEETS.map(([id, name]) => (
            <button key={id} className="theme-dot sheet-dot" title={name} aria-label={`${name} 속지 색`} aria-pressed={id === prefs.sheet} onClick={() => onChange({ sheet: id })}>
              <span style={{ background: sheetColor(id) || '#fff' }} />
            </button>
          ))}
          <ColorPicker
            palette
            color={sheetColor(prefs.sheet) || theme.paper}
            custom={prefs.sheet.startsWith('#')}
            onColor={(color) => onChange({ sheet: color })}
            basics={SHEETS.map(([id]) => sheetColor(id) || '#ffffff')}
            kept={slotsOf(prefs.sheetColors, (sheetColors) => onChange({ sheetColors }))}
          />
        </div>
        <h3>다이어리 질감</h3>
        <div className="row">
          {SKINS.map(([id, name]) => (
            <button key={id} className="chip" aria-pressed={id === prefs.skin} onClick={() => onChange({ skin: id })}>
              {name}
            </button>
          ))}
        </div>
        <h3>하루 일기 속지</h3>
        <div className="row">
          {PAPERS.map(([id, name]) => (
            <button key={id} className="swatch" title={name} aria-label={`${name} 속지`} aria-pressed={id === prefs.paper} onClick={() => onChange({ paper: id })}>
              {/* 하루 일기 장 전체를 같은 비율로 줄여 보여 준다. */}
              <svg className="paper-sample" viewBox="-14 4 378 396" aria-hidden>
                <PanelBackground title="" theme={theme} paper={id} />
              </svg>
            </button>
          ))}
        </div>
        {prefs.memo && (
          <>
            <h3>메모 속지</h3>
            <div className="row">
              {PAPERS.map(([id, name]) => (
                <button key={id} className="swatch" title={name} aria-label={`메모 ${name} 속지`} aria-pressed={id === prefs.memoPaper} onClick={() => onChange({ memoPaper: id })}>
                  <svg className="paper-sample" viewBox="-14 4 378 396" aria-hidden>
                    <PanelBackground title="" theme={theme} paper={id} />
                  </svg>
                </button>
              ))}
            </div>
          </>
        )}
        <h3>손잡이</h3>
        <div className="row">
          {/* 직접 넣은 사진일 때만 따로 보여 준다. 오리는 단추에 그림이 있다. */}
          {prefs.knob && prefs.knob !== 'circle' && <img className="knob-preview" src={prefs.knob} alt="지금 손잡이 그림" />}
          <button className="chip" onClick={addKnob}>
            <ImagePlus size={16} aria-hidden />
            사진에서 누끼 따기
          </button>
          <button className="chip" aria-pressed={!prefs.knob} onClick={() => onChange({ knob: '' })}>
            <img src={knobPicture('')} alt="" />
            오리
          </button>
          <button className="chip" aria-pressed={prefs.knob === 'circle'} onClick={() => onChange({ knob: 'circle' })}>
            동그라미
          </button>
        </div>
        <h3>다이어리 표지</h3>
        <div className="covers">
          {covers.map(({ id, name }) => (
            <button key={id} className="swatch" title={name} aria-label={`${name} 표지`} aria-pressed={id === prefs.cover} onClick={() => onChange({ cover: id })}>
              <svg viewBox="0 0 200 260" aria-hidden>
                <CoverFill cover={id} width={200} height={260} />
              </svg>
            </button>
          ))}
          <button className="swatch add" onClick={addCover}>
            <ImagePlus size={22} aria-hidden />
            내 사진
          </button>
        </div>
            </>
          )}
          {tab === 'detail' &&
            TOGGLES.map(([group, items]) => (
              <section key={group}>
                <h3>{group}</h3>
                {group === '화면' && (
                  <div className="side-row">
                    <span>노트·테이프 판 위치</span>
                    <div className="mode" role="group" aria-label="노트·테이프 판 위치">
                      <button aria-pressed={!right} onClick={() => onChange({ stand: spotOf('left') })}>
                        왼쪽
                      </button>
                      <button aria-pressed={right} onClick={() => onChange({ stand: spotOf('right') })}>
                        오른쪽
                      </button>
                    </div>
                  </div>
                )}
                <div className="switches">
                  {items.map(([key, title, help]) => (
                    <button key={key} role="switch" aria-checked={prefs[key]} onClick={() => onChange({ [key]: !prefs[key] })}>
                      <span>
                        {title}
                        <small>{help}</small>
                      </span>
                      <i aria-hidden />
                    </button>
                  ))}
                </div>
                {group === '필기' && (
                  <div className="row stabilize" role="group" aria-label="손떨림 보정">
                    <span>손떨림 보정</span>
                    {STEADY.map(([level, name]) => (
                      <button key={level} className="chip" aria-pressed={prefs.stabilize === level} onClick={() => onChange({ stabilize: level })}>
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            ))}
          {tab === 'save' && (
            <>
        <h3>그림으로 저장</h3>
        <div className="row">
          <button className="chip" onClick={onSaveImage}>
            <ImageDown size={16} aria-hidden />
            지금 장을 그림으로 저장
          </button>
        </div>
        <h3>백업</h3>
        <p className="hint">필기는 지금처럼 자동으로 저장됩니다. 다른 기기나 새 앱으로 옮길 때 파일로 받아 불러오세요.</p>
        <div className="row">
          <button
            className="chip"
            onClick={() =>
              exportBackup().then(onError, (cause: unknown) => {
                console.error('백업을 만들지 못했습니다.', cause);
                onError('백업을 만들지 못했습니다.');
              })
            }
          >
            <FileDown size={16} aria-hidden />
            {hasBackupFolder() ? '지금 백업하기' : '백업 파일 받기'}
          </button>
          <button className="chip" onClick={() => (picking.current = chooseBackup(onError))}>
            <FileUp size={16} aria-hidden />
            {hasBackupFolder() ? '파일 골라 불러오기' : '백업 불러오기'}
          </button>
          {hasBackupFolder() && (
            <>
              <button className="chip" onClick={() => importSaved('latest').then(onError, () => onError('백업을 불러오지 못했습니다.'))}>
                <FileUp size={16} aria-hidden />
                저장된 백업 불러오기
              </button>
              <button className="chip" onClick={() => importSaved('previous').then(onError, () => onError('백업을 불러오지 못했습니다.'))}>
                <FileUp size={16} aria-hidden />
                바로 앞 백업 불러오기
              </button>
            </>
          )}
        </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { useRef, useState } from 'preact/hooks';
import { type Action, type Lead, type Stage, SITE, STAGES, STAGE_TITLE, digits, dtFull, dtShort, goods, sum, telHref, usd } from './leads-model';

/* Карточка заявки – перенос EV admin_lead.py (в TEYES – seo_admin/ev/lead_card.py): Покупатель → Что хотел →
   Откуда пришёл → Статус (архив шестым пунктом) → Комментарии → Служебное → Удалить (окно с архивом).
   Удаление – только здесь и только через окно (правило владельца 27.10.2026 для всех ЛК). */

const Row = ({ k, children }: { k: string; children: any }) => <div class="lc-row"><span>{k}</span><span>{children}</span></div>;

const PageLink = ({ route }: { route: string }) =>
  !route ? <>–</> : route.startsWith('/') && !route.startsWith('//')
    ? <a href={SITE + route} target="_blank" rel="noopener">{route}</a>
    : <>{route}</>;

export default function LeadCard({ lead: l, all, busy, act, onOpen, onBack }: {
  lead: Lead; all: Lead[]; busy: boolean;
  act: (a: Action) => Promise<boolean>; onOpen: (id: string) => void; onBack: (view: 'board' | 'list' | 'archive') => void;
}) {
  const [text, setText] = useState('');
  const dlg = useRef<HTMLDialogElement>(null);
  const arch = !!l.archivedAt;
  const others = all.filter((o) => o.id !== l.id && l.phone && digits(o.phone) === digits(l.phone));
  const pick = (stage: Stage | 'archive') => act({ action: 'stage', id: l.id, stage });
  const ask = () => dlg.current?.showModal ? dlg.current.showModal() : dlg.current?.setAttribute('open', '');
  const shut = () => dlg.current?.close ? dlg.current.close() : dlg.current?.removeAttribute('open');

  return (
    <div class="lc">
      <p class="lc-back"><a href="#" onClick={(e) => { e.preventDefault(); onBack(arch ? 'archive' : 'board'); }}>← {arch ? 'к архиву' : 'к доске'}</a>
        <a href="#" onClick={(e) => { e.preventDefault(); onBack('list'); }}>к списку</a></p>

      <section class="panel">
        <h2>Заявка № {l.id} <span class="lc-tag">{arch ? 'Архив' : STAGE_TITLE[l.stage]}</span> <span class="lc-when">{dtFull(l.createdAt)}</span></h2>
        <Row k="Имя">{l.name}</Row>
        <Row k="Телефон">{l.phone ? <a class="lc-phone" href={telHref(l.phone)}>{l.phone}</a> : '–'}</Row>
        {l.email && <Row k="Почта"><a href={`mailto:${l.email}`}>{l.email}</a></Row>}
        <Row k="Уже обращался">{others.length
          ? others.slice(0, 10).map((o, i) => <>{i > 0 && ', '}<a href={`#lead=${o.id}`} onClick={(e) => { e.preventDefault(); onOpen(o.id); }}>№ {o.id}</a> от {dtShort(o.createdAt)}{o.archivedAt ? ' (в архиве)' : ''}</>)
          : 'нет, первая заявка с этого номера'}</Row>
      </section>

      <section class="panel">
        <h2>Что хотел</h2>
        <Row k="Форма">{l.form}</Row>
        {l.formDetail.length > 0 && <Row k="Расчёт и сборка"><ul class="lc-list">{l.formDetail.map((d) => <li>{d}</li>)}</ul></Row>}
        {l.items.length > 0 && <Row k="Автомобиль">{goods(l)}{sum(l) > 0 && <> · <b>{usd(sum(l))}</b></>}</Row>}
        <Row k="Страница заявки"><PageLink route={l.page} /></Row>
        <Row k="Комментарий клиента">{l.message || 'клиент ничего не написал'}</Row>
        {l.extra.map(([k, v]) => <Row k={k}>{v}</Row>)}
      </section>

      <section class="panel">
        <h2>Откуда пришёл</h2>
        <Row k="Канал"><b>{l.channel}</b></Row>
        {l.campaign && <Row k="Кампания">{l.campaign}</Row>}
        <Row k="Страница входа">{l.landing ? <PageLink route={l.landing} /> : 'сайт не передал'}</Row>
        {l.marks && <Row k="Метки ссылки"><span class="lc-marks">{l.marks}</span></Row>}
        {l.referrer && <Row k="Переход с">{l.referrer}</Row>}
      </section>

      <section class="panel">
        <h2>Статус</h2>
        <div class="lc-pick">
          {STAGES.map((s) => <button type="button" disabled={busy} class={l.stage === s && !arch ? 'on' : ''} onClick={() => pick(s)}>{STAGE_TITLE[s]}</button>)}
          <button type="button" disabled={busy} class={arch ? 'on' : ''} onClick={() => !arch && pick('archive')}>Архив</button>
        </div>
      </section>

      <section class="panel">
        <h2>Комментарии</h2>
        {l.comments.length ? l.comments.map((c) => <div class="lc-cmt"><i>{dtFull(c.at)}</i>{c.text}</div>) : <p class="lc-empty">Комментариев нет</p>}
        <form onSubmit={async (e) => { e.preventDefault(); if (text.trim() && await act({ action: 'comment', id: l.id, text })) setText(''); }}>
          <textarea value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} placeholder="Что обсудили, о чём договорились" required />
          <button class="btn primary" type="submit" disabled={busy}>Добавить</button>
        </form>
      </section>

      <section class="panel">
        <h2>Служебное</h2>
        <Row k="Создана">{dtFull(l.createdAt)}</Row>
        {l.updatedAt && <Row k="Изменена">{dtFull(l.updatedAt)}</Row>}
        {l.history.length > 0 && <Row k="История">{l.history.map((h) => <div>{dtShort(h.at)} – {h.text}</div>)}</Row>}
      </section>

      {arch && (
        <section class="panel">
          <h2>Заявка в архиве</h2>
          <Row k="Убрана в архив">{dtFull(l.archivedAt)}</Row>
          <Row k="Где её видно">в разделе «Архив»; на доске и в списке её нет</Row>
          <Row k="Статистика">заявка осталась в базе и в выгрузке CSV</Row>
          <button class="btn primary" style="margin-top:14px" disabled={busy} onClick={() => act({ action: 'stage', id: l.id, stage: 'unarchive' })}>Вернуть на доску</button>
        </section>
      )}

      <section class="panel lc-danger">
        <h2>Удалить заявку</h2>
        <p>Удаление навсегда убирает заявку и её комментарии из базы. Восстановить будет нечем, и заявка исчезнет из выгрузки заявок.</p>
        <button class="lc-btn-danger" type="button" onClick={ask}>Удалить заявку</button>
      </section>

      <dialog class="lc-ask" ref={dlg}>
        <h3>Удалить заявку № {l.id}?</h3>
        <p>{l.name}, {l.phone || 'без телефона'} от {dtFull(l.createdAt)} будет удалена <b>навсегда</b> – вместе с комментариями и историей. Восстановить её будет нельзя.</p>
        <p>{arch ? 'Заявка уже в архиве – удаление уберёт её из базы насовсем.'
          : 'Если заявка просто отработана, оказалась дублем или ошибкой – перенесите её в архив: она уйдёт с доски, но останется целиком, и её можно будет вернуть.'}</p>
        <div class="lc-ask__btns">
          {!arch && <button class="btn primary" type="button" disabled={busy} onClick={async () => { shut(); await pick('archive'); }}>Перенести в архив</button>}
          <button class="lc-btn-danger" type="button" disabled={busy} onClick={async () => { shut(); if (await act({ action: 'delete', id: l.id })) onBack(arch ? 'archive' : 'board'); }}>Удалить навсегда</button>
          <button class="btn ghost" type="button" onClick={shut}>Отмена</button>
        </div>
      </dialog>
    </div>
  );
}

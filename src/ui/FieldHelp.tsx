import type { ReactNode } from 'react';
import { DEGREE_ROMAN, degreeName, FUNCTION_LABEL, FUNCTION_OF, keyName, type FieldQuestion } from '../core/harmony/field';
import { chordSymbol } from '../core/theory/chords';

/** O que cada nome de grau quer dizer (I a VII). */
const MEANING = {
  major: [
    'a nota que dá nome ao tom; onde a música descansa.',
    'logo acima da tônica; costuma preparar a dominante.',
    'fica no meio do caminho entre a tônica e a dominante.',
    'logo abaixo da dominante; afasta a música do repouso.',
    'a 5ª nota do tom; cria a tensão que pede a tônica.',
    'logo acima da dominante; é o acorde do tom menor relativo.',
    'meio tom abaixo da tônica; puxa para ela.',
  ],
  minor: [
    'a nota que dá nome ao tom; onde a música descansa.',
    'logo acima da tônica; costuma preparar a dominante.',
    'fica no meio do caminho entre a tônica e a dominante; é o acorde do tom maior relativo.',
    'logo abaixo da dominante; afasta a música do repouso.',
    'a 5ª nota do tom. Aqui o acorde é menor e a tensão é fraca; muitas músicas usam a versão maior.',
    'logo acima da dominante.',
    'um tom abaixo da tônica (não meio tom); por isso puxa menos que a sensível.',
  ],
} as const;

/** Explicação da correção do campo harmônico: só abre quando a pessoa toca em "O que significa?". */
export default function FieldHelp({ q, strings, neck }: { q: FieldQuestion; strings: boolean; neck: boolean }) {
  const mode = q.step.key.mode;
  const seventh = q.step.family === 4;
  const T = q.target.degree;
  const row = (term: ReactNode, text: ReactNode, on = false, key?: number) => (
    <div key={key} className={`help-row${on ? ' is-target' : ''}`}>
      <dt>{term}</dt>
      <dd>{text}</dd>
    </div>
  );
  return (
    <div className="field-help">
      <h3>Os graus no tom de {keyName(q.step.key)}</h3>
      <dl>
        {q.field.map((f) => row(<><strong>{DEGREE_ROMAN[mode][f.degree]}</strong> {chordSymbol(f.chord)}</>, <><strong>{degreeName(mode, f.degree)}</strong>: {MEANING[mode][f.degree]}</>, f.degree === T, f.degree))}
      </dl>
      <h3>A função: o papel do acorde</h3>
      <dl>
        {row(<strong>T</strong>, <><strong>tônica</strong>: repouso, sensação de chegada.</>)}
        {row(<strong>SD</strong>, <><strong>subdominante</strong>: afastamento, a música sai do lugar.</>)}
        {row(<strong>D</strong>, <><strong>dominante</strong>: tensão, pede para voltar à tônica.</>)}
      </dl>
      <p>
        O nome diz o <strong>lugar</strong> na escala; a função diz o <strong>papel</strong>. Por isso {chordSymbol(q.field[2]!.chord)} se chama mediante e faz papel de{' '}
        {FUNCTION_LABEL[FUNCTION_OF[mode][2]!]}.
        {mode === 'minor' && ' O papel do ♭VII varia conforme o autor.'}
      </p>
      {neck && (
        <>
          <h3>As cores no braço</h3>
          <p>
            Cada cor é uma oitava, que troca no Dó: azul grave, verde médio, amarelo agudo (Dó e Ré não têm grave no violão). Duas bolinhas <strong>azuis</strong> são a mesma altura em cordas diferentes, e as{' '}
            <strong>verdes</strong> também; as amarelas podem ter mais de uma oitava. Aqui aparecem só as casas até a 12.
          </p>
        </>
      )}
      <h3>Os símbolos</h3>
      <dl>
        {row(<strong>I a VII</strong>, 'a ordem das notas da escala.')}
        {mode === 'minor' && row(<strong>♭</strong>, 'antes do grau: meio tom abaixo do mesmo grau no tom maior.')}
        {row(<strong>m</strong>, 'acorde menor. Sem “m”, é maior.')}
        {seventh ? (
          <>
            {row(<strong>7M</strong>, 'com a 7ª maior.')}
            {row(<strong>7</strong>, 'com a 7ª menor.')}
            {row(<strong>m7(♭5)</strong>, 'meio-diminuto: menor, com a 5ª meio tom abaixo e a 7ª menor.')}
          </>
        ) : (
          row(<strong>°</strong>, 'diminuto: menor, com a 5ª meio tom abaixo.')
        )}
        {row(<strong>F, 3, 5{seventh ? ', 7' : ''}</strong>, `as notas do acorde: F é a fundamental (dá nome ao acorde); as outras são a 3ª${seventh ? ', a 5ª e a 7ª' : ' e a 5ª'} a partir dela.`)}
        {strings && row(<strong>6ª: … 1ª:</strong>, 'a corda em que cada nota está, da mais grossa à mais fina.')}
      </dl>
    </div>
  );
}

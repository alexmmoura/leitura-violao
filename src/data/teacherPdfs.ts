/**
 * PDFs gratuitos do site "Violão para Todos", do prof. Carlinhos Moreira
 * (https://www.violaoparatodos.com.br/arquivos). O material é dele: aqui há só a lista de
 * endereços, e cada aparelho busca o arquivo direto do site dele. Nunca copiar os PDFs para o
 * repositório nem para o site do Claves.
 */
const BASE = 'https://www.violaoparatodos.com.br/_files/ugd/2fb967_';

export interface TeacherPdf {
  /** Id no aparelho (`vpt-…`). */
  readonly id: string;
  readonly title: string;
  readonly level: 1 | 2;
  readonly kind: 'música' | 'estudo';
  readonly url: string;
}

const ROWS: readonly (readonly [1 | 2, 'música' | 'estudo', string, string])[] = [
  [1, 'música', 'Canções para descobrir', '2c2bf3ca3c7d4bf1921100306e09ab02'],
  [1, 'música', 'Luar do Sertão em A', '161a3ab2b81b474fa773030202e0e17c'],
  [1, 'música', 'Luar do Sertão em D', 'ea8f1804b8604154a6136154a989d8bc'],
  [1, 'música', 'Noite Feliz - arranjo', 'bb5311a1b0df41c28f41305f43d1a63a'],
  [1, 'música', 'Noite Feliz - iniciantes', '40adaae5bda64df39bc674f214a1791c'],
  [1, 'música', 'Noite Feliz - oitava acima', '89ad45b70e174942888201e4e4fcad98'],
  [1, 'música', 'O Natal Existe - letra cifrada', '28f56100b04e46488a9862d4c53b677b'],
  [1, 'música', 'O Natal Existe - partitura e cifra', '250c2a9b901046b58f1ff69db3ce844e'],
  [1, 'música', 'Solo com Baixo 1 2 3', 'e04e10c08712435bbf41eaf0416cf4bf'],
  [1, 'música', 'Temas nas notas graves', 'd16817bf044b440ebc0788153cdd4e9d'],
  [1, 'música', 'We Wish You a Merry Christmas', 'b969e79d8d934b69b89fba6e892943ad'],
  [1, 'estudo', '12 Dedilhados', 'c3750ca396f54cf7af98e69d2e57fe23'],
  [1, 'estudo', 'Campo Harmônico E - 1 posição', 'c186e8ffe7ba436dace6824d63faee9d'],
  [1, 'estudo', 'Campo Harmônico Maior', '5403d2dbcb4c41368329f2723f702bf3'],
  [1, 'estudo', 'Como construir escalas e acordes', '22ec99ba7547497496e0e8d1e78dce6c'],
  [1, 'estudo', 'Dedilhado baião', 'ecb352bb6f30469bb96bde94d8431e18'],
  [1, 'estudo', 'Dicionário de cifras', '8ccc73fe8d57401b897982f1b2aa1dd6'],
  [1, 'estudo', 'Ditado rítmico', 'bd6e714088854f4788cba8ff7ef0726f'],
  [1, 'estudo', 'Escala de C em duetos', 'c9063845c2cd4a02a47770e2d26a618c'],
  [1, 'estudo', 'Escala E - 1 posição', '2c64367c08114fc0bf811eb650cacf4c'],
  [1, 'estudo', 'Escala e acordes Dm e A7', '2b86e08c3ddb4a738ab09922f016e2dd'],
  [1, 'estudo', 'Exercício de leitura rítmica', '2d58e1c6fa8f45628766420371ebea11'],
  [1, 'estudo', 'Improviso C e Am - 1 posição', 'daa427ad10e749b487540eb477a64bc1'],
  [1, 'estudo', 'Intervalos', '6e9be80f196f45ec9b1f3d868b6eeed1'],
  [1, 'estudo', 'Notas graves - corda 4', '77d93e0b6f0e48d1aeefb23d85306f92'],
  [1, 'estudo', 'Notas graves - corda 5', '2abb5ba507e84b0e90282aaccbb6a3de'],
  [1, 'estudo', 'Notas graves - corda 6', 'ad394f2a21bf4bf4b81954d1c5a22d78'],
  [1, 'estudo', 'Notas no braço', '559407e2b8db4938b57e7ca53d96fc28'],
  [2, 'música', 'Asa Branca', 'dff208b7b6a8404dbc67de985f899571'],
  [2, 'música', 'Exemplo Fingerstyle', '5d86a635b36a4eb6b8c68faedc352f27'],
  [2, 'música', 'Greensleeves 3-4', '66a4afb9c8354fe5971919b0537feee4'],
  [2, 'música', 'Greensleeves 6-8', '066c06e6e5414b24bea31a7535583d47'],
  [2, 'música', 'Jingle Bells', 'cece973565ae4bd29f209ae4e87d3633'],
  [2, 'música', 'Melodia harmonizada em 6 posições', 'a7dbfd9e32fe409d9b84616a82eb492d'],
  [2, 'música', 'Romance de Amor', 'f8b6ab7576c64e939b0cbcc113ecde54'],
  [2, 'música', 'Sino de Belém - intermediário', 'bf51cf0f68a14df5a8c536fd2b0580c1'],
  [2, 'música', 'Solo com Baixo 4', '3f6390a08fb741a1a368b20997cf16c4'],
  [2, 'música', 'Solo com Baixo 5', 'c4e8808d4f4342779250ceb18cdac5a5'],
  [2, 'música', 'Solo com Baixo SBA 01', '0f3bd318705d4cbeb71b8d575b3e455c'],
  [2, 'música', 'Tema de Abertura do Canal', 'b0d209c37c594d3db26c5e195c7694fa'],
  [2, 'música', 'Uma harmonia mil melodias', '65cd1900dcb2442ca19ddb41064dffd9'],
  [2, 'estudo', 'Acordes Dominantes V7', '46808cdf4f0a4e468368cd794f118b58'],
  [2, 'estudo', 'Acordes X Escalas', '20d7475bc2b24dd48a4e45d14626643c'],
  [2, 'estudo', 'Análise Harmônica', '77c17e46ecd74407a2531a7f95147c17'],
  [2, 'estudo', 'CAGED - escalas acordes e arpejos', '4d258f4c92814d47bda0bc141ed84167'],
  [2, 'estudo', 'Campo Harmônico - maiores e menores', 'ad427c5acd354e9faf58e58b533ea6cb'],
  [2, 'estudo', 'Campo Harmônico E - 2 posição', '9f45ee831d2b4c0cba98b49388d16d10'],
  [2, 'estudo', 'Campo Harmônico E - 3 posição', '117a8464968c43d29a1b4e9fd6bdf868'],
  [2, 'estudo', 'Campo Harmônico E - 4 posição', '1804342985214a27a62d9bf145c3b958'],
  [2, 'estudo', 'Campo Harmônico E - 5 posição', '93151e4205894f1d99e8b9391efde43f'],
  [2, 'estudo', 'Campo Harmônico Menor', 'cfe930881fff45259c05fc4bc3c691c3'],
  [2, 'estudo', 'Dedilhado e solo com apoio', '6e35bb2b606b4839bd982c7f006792cb'],
  [2, 'estudo', 'Escala E - 2 posição', '75e3a3d8843143a2b3dc68dbe3a42874'],
  [2, 'estudo', 'Escala E - 3 posição', '8929ef61ee3d44bc9b2095f96be4021a'],
  [2, 'estudo', 'Escala E - 4 posição', 'b7e4820df8ed4ac3b2c9dd097a8690e2'],
  [2, 'estudo', 'Escala E - 5 posição', 'd518631f8e8b40e691d7eb825dcb2d94'],
  [2, 'estudo', 'Escalas - 7 formas', 'ef8cbc8fcafb4debaab3948e3c5b5258'],
  [2, 'estudo', 'Escalas X Acordes - 1 posição de C', '91a90c5ae5464771a2f73af2e30039e1'],
  [2, 'estudo', 'Improviso C e Am - 2 posição', '3cc5fbae3e7f4dbdb408efebd429a772'],
  [2, 'estudo', 'Improviso C e Am - 3 posição', 'c74709213fae4aefbcefb2f5cd113f4a'],
  [2, 'estudo', 'Improviso C e Am - 4 posição', '1c6d91949af34780ba4676ea07d5a65e'],
  [2, 'estudo', 'Para cifrar', '492fc7269a4c46098bf932f4ba079544'],
  [2, 'estudo', 'Pentatônicas - digitações', 'd0f7764df7a144429706574207ecc2ba'],
  [2, 'estudo', 'Tríades em acordes de 5 sons', '97bd94941bc54291a404406a95192cea'],
  [2, 'estudo', 'Tríades sobre tétrades', 'e9b3041fc8cb423f9d990b7c35188cda'],
];

export const TEACHER_PDFS: readonly TeacherPdf[] = ROWS.map(([level, kind, title, file]) => ({ id: `vpt-${file}`, title, level, kind, url: `${BASE}${file}.pdf` }));

const byTitle = new Map(TEACHER_PDFS.map((p) => [p.title, p]));
/** Nível pelo nome: vale também para quem já tinha posto o mesmo PDF pelo .zip. */
export const teacherLevel = (title: string): 1 | 2 | undefined => byTitle.get(title)?.level;

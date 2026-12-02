# Anki Desktop

O [backup](./backup.json) guarda preferências locais do Anki 26.09.4 e os códigos, estados de ativação e configurações dos complementos. O AnkiWeb sincroniza a coleção, incluindo as opções dos baralhos. Este backup guarda a configuração do desktop separadamente das credenciais, da coleção e dos arquivos de mídia. [Sincronização](https://docs.ankiweb.net/manual/syncing) · [Arquivos locais do Anki](https://docs.ankiweb.net/manual/files)

## Restaurar no Linux

1. Abra o Anki e crie ou selecione o perfil de destino.
2. Em **Ferramentas → Complementos → Obter complementos**, instale os complementos do backup.

   | Código | Complemento |
   | --- | --- |
   | `1052724801` | BetterSearch |
   | `1300407681` | Heatmap Continued |
   | `1336351738` | Auto Markdown |
   | `1498951013` | Deep Dive Stats |
   | `2117554822` | Edit Field During Review (Native) |

3. Feche o Anki. Para a instalação oficial em `/usr/local`, rode o comando a partir da raiz do repositório.

   ```sh
   PYTHONPATH=/usr/local/share/anki/app_packages \
     /usr/local/share/anki/python/bin/python3 .local/share/Anki2/restaurar.py
   ```

   Se houver mais de um perfil, acrescente `--perfil "Nome do perfil"`. Para uma pasta de dados fora do caminho padrão, acrescente `--base /caminho/para/Anki2`.

4. Reabra o Anki e entre na sua conta para baixar a coleção do AnkiWeb.

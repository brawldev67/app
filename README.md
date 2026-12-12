# BrawlDev

BrawlDev は、Brawl Stars のライブ観戦、バトルカード編集、ゲームアセット確認をまとめたWebツールです。ライブデータはBSInfo APIを利用して取得します。

## 主な機能

- ライブ観戦ビューアー
- BSInfo API / アセットのプロキシ取得とローカルキャッシュ
- 左上のコンソールからサーバーログを確認
- Config 内でローカルサーバー・API・観戦セッション・ストリームの接続状態を確認
- プレイヤーの登録とワンタップ呼び出し
- スマートフォン向けレイアウト
- アセットストア（3Dモデルの回転プレビュー・サウンド再生）
- LAN内の別端末からのアクセス、Config内の全端末共通URL表示
- ベータ版の軽量化設定（ON時のみ描画負荷・FPS・再生バッファを抑制）

## 起動・全端末からアクセス

必要環境: Node.js 22 以上 25 未満

```bash
npm ci
npm start
```

起動後、ターミナルに **全端末共通URL** が1つ表示されます（例: `http://192.168.1.20:8080/`）。その同じURLをMac・iPhone・iPad・Windowsなど、すべての端末で開いてください。

- サーバーは `0.0.0.0:8080` で待ち受けます。1台のMacをサーバーにして、同じWi-Fi/LAN上の複数端末から同時にアクセスできます。
- `.local` やmDNSによる名前解決は使いません。起動時に検出したLAN内IPv4アドレスをURLに使います。
- 接続する全端末をサーバーと同じWi-Fi/LANに接続してください。
- サーバーを起動したターミナルは利用中は閉じないでください。停止すると全端末から接続できなくなります。
- macOSのファイアウォール確認が出たらNode.jsの受信接続を許可してください。
- 学校・ホテル・ゲスト用Wi-Fiなど、端末間通信を禁止しているネットワークでは接続できません。
- Wi-Fiを切り替えるとLAN IPが変わる場合があります。その場合はサーバーを再起動し、新しく表示されたURLを全端末で使ってください。
- ポート8080が既に使用中の場合は起動を停止します。先に古いサーバーを終了してください。

macOSは `start.command`、Windowsは `start.bat` から起動できます。アセットストアは共通URLの末尾を `/asset-store` にするだけです。


## Webサイトとして公開 (Render)

BrawlDevのライブ観戦機能は Node.js サーバーが `/data/*` API とライブイベントストリームを中継するため、GitHub Pages のような静的サイトホスティングだけでは動きません。GitHub はソース管理に使い、Render の Web Service でサーバーを実行します。

1. このフォルダの中身を GitHub リポジトリのルートにアップロードします。
2. Render にログインし、**New → Blueprint** を選びます。
3. GitHub アカウントを接続して、このリポジトリを選択します。
4. リポジトリ直下の `render.yaml` が読み込まれたことを確認してデプロイします。
5. デプロイ完了後、Render が発行する `https://<service-name>.onrender.com/` を開きます。

`render.yaml` は Node.js Web Service、`npm ci --omit=dev`、`npm start`、`/viewer-health` のヘルスチェックを設定済みです。GitHub の `main` ブランチに push すると、Render 側の自動デプロイも有効になります。

### 無料プランの注意

- Render の Free Web Service は 15 分間アクセスがないとスリープし、次のアクセスで起動するまで待ち時間が発生します。ライブ観戦を常時使う用途では有料プランを検討してください。
- Free Web Service のファイルシステムは一時的です。`.cache/` の取得済みアセットは再起動・スリープ・再デプロイで消え、必要に応じて再取得されます。
- サーバーログはメモリ上に保持されるため、再起動・再デプロイで消えます。
- 登録プレイヤーはブラウザのローカルストレージに保存されます。端末・ブラウザ間では同期されません。

## 公開前の確認事項

- このサーバーは BSInfo API を中継します。公開すると、サイト利用者のアクセスがデプロイ先サーバーから上流 API へ送られます。アクセス量・上流 API の利用条件を確認し、必要に応じて認証やアクセス制限を追加してください。
- コンソール表示 API はサーバーログを返します。UUID 形式の観戦セッション ID は表示前にマスクしていますが、ログには接続先パスやステータスが含まれます。
- リポジトリ内にはゲーム由来の可能性があるデータ／アセットや外部ライブラリが含まれています。公開前に、それぞれの再配布条件・利用規約・ライセンスを確認してください。現時点で本リポジトリ共通の LICENSE は設定していません。
- GitHub リポジトリを Public にすると、コードと同梱ファイルを誰でも閲覧できます。最初は Private でデプロイ確認し、公開権限を確認してから Public に切り替える方法もあります。


## Battle Card Studio

既存の `BattleIntroUI` とゲームのバトル開始演出アセットを使い、試合開始前のカード演出を手動編集・再生するページです。

- 共通URLの末尾を `/battle-card-studio` にして開きます。
- 青チーム／赤チームの6プレイヤーを切り替えて、プレイヤー名、プロフィールアイコンID、ピンズID、称号ID、フレームID、フレームレベル、エンブレム数値、名声ポイントを変更できます。
- タイムラインをスクラブし、0.5〜2倍速で再生できます。変更内容はブラウザに自動保存され、JSONで書き出し／読み込みできます。
- 効果音のON/OFF、単体バトルカード表示（入退場アニメーションなし）、キャラクターID／スキンIDの設定に対応。
- アニメーションをHTML、アニメーションSVG、WebM動画として書き出せます。HTML／SVGは透過背景または指定色、WebMはブラウザのMediaRecorder対応に依存します。プレビュー効果音はWeb Audioによる短いUI効果音です。WebM動画にもON時は開始／終了音を収録します（HTML／SVGは映像のみ）。
- タイトル・フレームの候補は BattleIntroUI が読む `intro-ui/card-data.json` が取得できた場合に入力補助へ表示されます。候補データがない場合もIDを直接入力できます。
- プロフィールアイコンとピンズ画像は `battle-card-content.mjs` と同じ参照ID／BSInfo CDN方式で読み込みます。

このページはゲームの試合開始画面を編集・プレビューするためのもので、ゲーム内アカウントの装備を変更したり、実際の対戦相手の非公開情報を取得したりはしません。

## 技術情報

- Node.js の標準 HTTP サーバーのみを使用し、外部 npm 依存パッケージはありません。
- `UPSTREAM` の既定値は `https://api.bsinfox.com` です。
- Render Blueprint: `render.yaml`
- GitHub Actions: `.github/workflows/check.yml`

## Oracle Cloud Always Free で常時公開

Render Free のスリープを避けてMacの電源を切った状態でも動かす場合は、Oracle Cloud Infrastructure (OCI) の Always Free Compute VM にこのNode.jsサーバーを配置できます。Always Free の範囲内であれば継続料金なしで利用できますが、無料枠の容量・リージョン在庫・利用条件に依存し、無停止や永久利用を保証するものではありません。

### 重要な注意

- OCIアカウント登録時に本人確認用のクレジットカード／デビットカードが必要になる場合があります。通常のAlways Free枠を超えるリソースを作ると課金される可能性があるため、必ず「Always Free Eligible」と表示されたリソースだけを選択してください。
- Always Free の Ampere A1 は月あたり合計 1,500 OCPU時間・9,000 GB時間（合計 2 OCPU / 12 GB相当）が無料枠です。AMD Micro VM も対象です。
- OCIは、7日間にわたりCPU・ネットワーク（A1ではメモリも）の使用率が所定基準を下回るAlways Free Computeをアイドルと判定し、回収する場合があります。
- ホームリージョンに空き容量がなくVMを作成できないことがあります。
- セキュリティ更新、バックアップ、ファイアウォール、SSH鍵の管理は利用者側の責任です。

### デプロイ概要

1. OCI Free Tier に登録し、ホームリージョンを選択します。
2. Compute Instance を作成します。Ubuntu または Oracle Linux の Always Free Eligible イメージを選び、Ampere A1（無料枠内）または AMD Micro を指定します。
3. VCN の Ingress Rules で TCP 8080 を許可するか、推奨構成として Caddy/Nginx を前段に置いて HTTPS (443) のみ公開します。
4. VMにNode.js 22以上をインストールし、このフォルダをGitHubからcloneします。
5. `npm start` を systemd サービスとして登録し、自動起動・異常終了時の再起動を有効にします。
6. HTTPS化する場合はドメインを用意し、Caddy等でTLSを設定します。

Dockerfileも同梱しています。Dockerを使う場合は `docker build -t bsinfo-live-viewer .` の後、`docker run -d --restart unless-stopped -p 8080:8080 -e PORT=8080 --name bsinfo-live-viewer bsinfo-live-viewer` で起動できます。

公式情報:
- OCI Always Free リソース: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- OCI Free Tier (日本語): https://www.oracle.com/jp/cloud/free/

このリポジトリにはOCIアカウント情報やSSH秘密鍵を絶対に追加しないでください。

## 静的ホスティングについて

バトルカードスタジオとアセットストアは、HTML/CSS/ES Modulesと同梱カタログだけで画面を起動できるようにしています。`asset-catalog.json` は `bank/manifest.json` から事前生成した一覧データで、再生成する場合は次を実行します。

```bash
node tools/build-static-catalog.mjs
```

静的ホスティング用の素材接続先は `static-config.js` の `assetOrigin` で設定します。初期値は `https://api.bsinfox.com` です。カード演出素材、3Dモデル本体、サウンド本体はZIPに含まれていないため、ブラウザからこの素材サーバーへ直接アクセスします。素材サーバーがクロスオリジンアクセス（CORS）を許可していない場合、静的ページ自体は開きますが、素材プレビューは読み込めません。その場合はCORSを許可した素材配信元を指定するか、従来の `node server.mjs` を使ってください。

`node server.mjs` で起動した場合はサーバーが `static-config.js` を同一オリジン設定に置き換え、従来どおり不足素材を上流から補完します。Cloudflare Pages、Netlifyなどに配置する場合はリポジトリのルートを公開ディレクトリにしてください。トップページは `index.html` から `live.html` を開きます。

主な静的ページ:

- `./live.html` — Live Viewer
- `./battle-card-studio.html` — Battle Card Studio
- `./asset-store.html` — Asset Library

## アイコン・ホーム画面追加（iPhone / iPad）

- `favicon.ico` と `icons/` に、提供された開発者スカルのアイコンを各サイズのPNGで同梱しています。ブラウザーのタブ、iOS/iPadOSのホーム画面アイコン、PWAのインストールアイコンで共通のデザインを使用します。
- `site.webmanifest` は `display: standalone` とし、ホーム画面から起動したときはブラウザーのアドレスバーを表示しないアプリ風表示になります。
- iPhone/iPadではHTTPSで公開したサイトをSafariで開き、共有メニューから「ホーム画面に追加」を選択してください。「Webアプリとして開く」が表示される場合は有効にして追加します。
- ホーム画面への追加には、公開先がHTTPSであることが必要です。アプリ画面はホーム画面から起動できますが、ゲーム素材やライブデータの取得にはネットワーク接続が必要です。

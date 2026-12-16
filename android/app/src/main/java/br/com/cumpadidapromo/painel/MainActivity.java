package br.com.cumpadidapromo.painel;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.text.InputType;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * App do painel Cumpadi da Promo: abre o painel (o mesmo do computador) numa tela cheia.
 * O endereco do painel e digitado na primeira vez e pode ser trocado depois
 * (segure o icone do app > "Trocar endereco", ou pela tela de erro de conexao).
 */
public class MainActivity extends Activity {

    private static final String PREFS = "painel";
    private static final String CHAVE_ENDERECO = "endereco";
    private static final String ACAO_TROCAR = "br.com.cumpadidapromo.painel.TROCAR_ENDERECO";
    private static final int PEDIDO_ARQUIVO = 10;
    /** Endereco do servidor 24h (VPS), ja preenchido na primeira vez. Pode ser trocado na tela de endereco. */
    private static final String ENDERECO_PADRAO = "https://35-209-90-86.sslip.io";

    private static final int VERDE = Color.parseColor("#1E6B3A");
    private static final int LARANJA = Color.parseColor("#F28C1E");
    private static final int CREME = Color.parseColor("#FDF6E9");

    private FrameLayout raiz;
    private WebView web;
    private ProgressBar carregando;
    private View telaErro;
    private ValueCallback<Uri[]> callbackArquivo;

    @Override
    protected void onCreate(Bundle salvo) {
        super.onCreate(salvo);
        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(VERDE);
        setContentView(raiz);

        String endereco = enderecoSalvo();
        if (endereco == null || ACAO_TROCAR.equals(getIntent().getAction())) {
            mostrarTelaEndereco(endereco);
        } else {
            abrirPainel(endereco, salvo);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (ACAO_TROCAR.equals(intent.getAction())) mostrarTelaEndereco(enderecoSalvo());
    }

    // ---------- Endereco ----------

    private String enderecoSalvo() {
        return getSharedPreferences(PREFS, MODE_PRIVATE).getString(CHAVE_ENDERECO, null);
    }

    private void salvarEndereco(String endereco) {
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(CHAVE_ENDERECO, endereco).apply();
    }

    /** Aceita "painel.meusite.com.br", "192.168.0.10:3000" ou o endereco completo. */
    private static String normalizar(String texto) {
        String t = texto.trim();
        if (t.isEmpty()) return null;
        if (!t.startsWith("http://") && !t.startsWith("https://")) {
            boolean local = t.matches("^(\\d{1,3}\\.){3}\\d{1,3}(:\\d+)?(/.*)?$") || t.startsWith("localhost");
            t = (local ? "http://" : "https://") + t;
        }
        while (t.endsWith("/")) t = t.substring(0, t.length() - 1);
        Uri u = Uri.parse(t);
        if (u.getHost() == null || u.getHost().isEmpty()) return null;
        return t;
    }

    private void mostrarTelaEndereco(String atual) {
        if (web != null) {
            web.destroy();
            web = null;
        }
        raiz.removeAllViews();

        ScrollView rolagem = new ScrollView(this);
        rolagem.setFillViewport(true);
        LinearLayout caixa = new LinearLayout(this);
        caixa.setOrientation(LinearLayout.VERTICAL);
        caixa.setGravity(Gravity.CENTER_HORIZONTAL);
        int p = dp(28);
        caixa.setPadding(p, dp(56), p, p);

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo);
        caixa.addView(logo, new LinearLayout.LayoutParams(dp(110), dp(110)));

        TextView titulo = texto("Cumpadi da Promo", 26, true);
        titulo.setPadding(0, dp(20), 0, dp(8));
        caixa.addView(titulo);

        TextView explica = texto(
                "Confira o endereço do seu painel e toque em Conectar. É o mesmo que você abre no navegador.", 15, false);
        explica.setAlpha(0.9f);
        caixa.addView(explica);

        final EditText campo = new EditText(this);
        campo.setSingleLine(true);
        campo.setHint("painel.seudominio.com.br");
        campo.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        campo.setImeOptions(EditorInfo.IME_ACTION_GO);
        campo.setTextColor(Color.parseColor("#1B1B1B"));
        campo.setHintTextColor(Color.parseColor("#8A8A8A"));
        campo.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        campo.setPadding(dp(16), dp(14), dp(16), dp(14));
        campo.setBackground(fundoArredondado(CREME));
        campo.setText(atual != null ? atual : ENDERECO_PADRAO);
        LinearLayout.LayoutParams lpCampo = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lpCampo.topMargin = dp(24);
        caixa.addView(campo, larguraMaxima(lpCampo));

        Button botao = new Button(this);
        botao.setText("Conectar");
        botao.setAllCaps(false);
        botao.setTextColor(Color.WHITE);
        botao.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        botao.setTypeface(Typeface.DEFAULT_BOLD);
        botao.setBackground(fundoArredondado(LARANJA));
        LinearLayout.LayoutParams lpBotao = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(54));
        lpBotao.topMargin = dp(14);
        caixa.addView(botao, larguraMaxima(lpBotao));

        TextView dica = texto(
                "Para trocar depois: segure o ícone do app e toque em \"Trocar endereço\".", 13, false);
        dica.setAlpha(0.75f);
        dica.setPadding(0, dp(18), 0, 0);
        caixa.addView(dica);

        View.OnClickListener conectar = v -> {
            String endereco = normalizar(campo.getText().toString());
            if (endereco == null) {
                Toast.makeText(this, "Digite um endereço válido.", Toast.LENGTH_SHORT).show();
                return;
            }
            salvarEndereco(endereco);
            abrirPainel(endereco, null);
        };
        botao.setOnClickListener(conectar);
        campo.setOnEditorActionListener((v, acao, ev) -> {
            conectar.onClick(v);
            return true;
        });

        rolagem.addView(caixa);
        raiz.addView(rolagem);
    }

    // ---------- Painel ----------

    private void abrirPainel(final String endereco, Bundle salvo) {
        raiz.removeAllViews();
        final String hostPainel = Uri.parse(endereco).getHost();

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#F7F5F0"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " CumpadiApp/1.0");

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web, true);

        web.addJavascriptInterface(new PonteArquivos(), "CumpadiApp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest pedido) {
                Uri u = pedido.getUrl();
                String esquema = u.getScheme() == null ? "" : u.getScheme();
                // Paginas do proprio painel ficam dentro do app
                if ((esquema.equals("http") || esquema.equals("https")) && hostPainel.equalsIgnoreCase(u.getHost())) {
                    return false;
                }
                // Lojas, WhatsApp, X, Telegram etc. abrem no app/navegador certo
                abrirFora(u);
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                carregando.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest pedido, WebResourceError erro) {
                if (pedido.isForMainFrame()) mostrarErro(endereco);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int progresso) {
                carregando.setVisibility(progresso < 100 ? View.VISIBLE : View.GONE);
                carregando.setProgress(progresso);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (callbackArquivo != null) callbackArquivo.onReceiveValue(null);
                callbackArquivo = callback;
                try {
                    startActivityForResult(params.createIntent(), PEDIDO_ARQUIVO);
                } catch (ActivityNotFoundException e) {
                    callbackArquivo = null;
                    return false;
                }
                return true;
            }
        });

        web.setDownloadListener((url, userAgent, disposicao, tipo, tamanho) -> baixar(url, userAgent, disposicao, tipo));

        raiz.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        carregando = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        carregando.setMax(100);
        carregando.setProgressTintList(android.content.res.ColorStateList.valueOf(LARANJA));
        raiz.addView(carregando, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(4)));

        if (salvo != null && web.restoreState(salvo) != null) return;
        web.loadUrl(endereco + "/");
    }

    private void mostrarErro(final String endereco) {
        if (telaErro != null) raiz.removeView(telaErro);
        LinearLayout caixa = new LinearLayout(this);
        caixa.setOrientation(LinearLayout.VERTICAL);
        caixa.setGravity(Gravity.CENTER);
        caixa.setBackgroundColor(VERDE);
        int p = dp(28);
        caixa.setPadding(p, p, p, p);
        caixa.setClickable(true);

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo);
        caixa.addView(logo, new LinearLayout.LayoutParams(dp(96), dp(96)));

        TextView titulo = texto("O painel não respondeu", 22, true);
        titulo.setPadding(0, dp(18), 0, dp(8));
        caixa.addView(titulo);
        TextView explica = texto("Confira se o computador ou servidor do sistema está ligado e com internet.\n\n"
                + endereco, 15, false);
        explica.setAlpha(0.9f);
        caixa.addView(explica);

        Button tentar = new Button(this);
        tentar.setText("Tentar de novo");
        tentar.setAllCaps(false);
        tentar.setTextColor(Color.WHITE);
        tentar.setTypeface(Typeface.DEFAULT_BOLD);
        tentar.setBackground(fundoArredondado(LARANJA));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(240), dp(52));
        lp.topMargin = dp(24);
        caixa.addView(tentar, lp);

        Button trocar = new Button(this);
        trocar.setText("Trocar endereço");
        trocar.setAllCaps(false);
        trocar.setTextColor(CREME);
        trocar.setBackgroundColor(Color.TRANSPARENT);
        LinearLayout.LayoutParams lp2 = new LinearLayout.LayoutParams(dp(240), dp(48));
        lp2.topMargin = dp(6);
        caixa.addView(trocar, lp2);

        telaErro = caixa;
        raiz.addView(caixa, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        tentar.setOnClickListener(v -> {
            raiz.removeView(telaErro);
            telaErro = null;
            if (web != null) web.reload();
        });
        trocar.setOnClickListener(v -> {
            telaErro = null;
            mostrarTelaEndereco(endereco);
        });
    }

    private void abrirFora(Uri u) {
        try {
            Intent i;
            if ("intent".equals(u.getScheme())) {
                i = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME);
            } else {
                i = new Intent(Intent.ACTION_VIEW, u);
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(this, "Nenhum app encontrado para abrir esse link.", Toast.LENGTH_SHORT).show();
        }
    }

    // ---------- Arquivos (artes de story e cupom) ----------

    private void baixar(String url, String userAgent, String disposicao, String tipo) {
        if (url.startsWith("data:")) {
            salvarDataUrl(url, null);
            return;
        }
        if (url.startsWith("blob:")) {
            String js = "(async()=>{try{const b=await (await fetch('" + url.replace("'", "\\'") + "')).blob();"
                    + "const r=new FileReader();r.onload=()=>CumpadiApp.salvar(r.result,'');r.readAsDataURL(b);}"
                    + "catch(e){CumpadiApp.salvar('','')}})()";
            web.evaluateJavascript(js, null);
            return;
        }
        try {
            String nome = URLUtil.guessFileName(url, disposicao, tipo);
            DownloadManager.Request pedido = new DownloadManager.Request(Uri.parse(url));
            pedido.addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url));
            pedido.addRequestHeader("User-Agent", userAgent);
            pedido.setMimeType(tipo);
            pedido.setTitle(nome);
            pedido.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            pedido.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, nome);
            ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(pedido);
            Toast.makeText(this, "Baixando " + nome, Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            abrirFora(Uri.parse(url));
        }
    }

    /** Recebe chamadas do JavaScript do painel. */
    private class PonteArquivos {
        @JavascriptInterface
        public void salvar(String dataUrl, String nome) {
            runOnUiThread(() -> salvarDataUrl(dataUrl, nome));
        }
    }

    private void salvarDataUrl(String dataUrl, String nome) {
        int virgula = dataUrl == null ? -1 : dataUrl.indexOf(',');
        if (virgula < 0) {
            Toast.makeText(this, "Não foi possível salvar a imagem.", Toast.LENGTH_SHORT).show();
            return;
        }
        String cabecalho = dataUrl.substring(5, virgula);
        String tipo = cabecalho.split(";")[0];
        if (tipo.isEmpty()) tipo = "image/png";
        String ext = tipo.contains("jpeg") ? "jpg" : tipo.contains("webp") ? "webp" : "png";
        byte[] bytes = cabecalho.contains("base64")
                ? Base64.decode(dataUrl.substring(virgula + 1), Base64.DEFAULT)
                : Uri.decode(dataUrl.substring(virgula + 1)).getBytes();
        String arquivo = (nome == null || nome.isEmpty()) ? "cumpadi-" + System.currentTimeMillis() + "." + ext : nome;

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, arquivo);
                v.put(MediaStore.MediaColumns.MIME_TYPE, tipo);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Cumpadi da Promo");
                Uri destino = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (destino == null) throw new IllegalStateException();
                try (OutputStream out = getContentResolver().openOutputStream(destino)) {
                    out.write(bytes);
                }
                Toast.makeText(this, "Imagem salva na Galeria (Cumpadi da Promo)", Toast.LENGTH_LONG).show();
            } else {
                File pasta = new File(getExternalFilesDir(Environment.DIRECTORY_PICTURES), "");
                pasta.mkdirs();
                File f = new File(pasta, arquivo);
                try (FileOutputStream out = new FileOutputStream(f)) {
                    out.write(bytes);
                }
                Toast.makeText(this, "Imagem salva em " + f.getAbsolutePath(), Toast.LENGTH_LONG).show();
            }
        } catch (Exception e) {
            Toast.makeText(this, "Não foi possível salvar a imagem.", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent dados) {
        if (pedido == PEDIDO_ARQUIVO && callbackArquivo != null) {
            callbackArquivo.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultado, dados));
            callbackArquivo = null;
            return;
        }
        super.onActivityResult(pedido, resultado, dados);
    }

    // ---------- Ciclo de vida ----------

    @Override
    public boolean onKeyDown(int tecla, KeyEvent ev) {
        if (tecla == KeyEvent.KEYCODE_BACK && web != null && telaErro == null && web.canGoBack()) {
            web.goBack();
            return true;
        }
        return super.onKeyDown(tecla, ev);
    }

    @Override
    protected void onSaveInstanceState(Bundle estado) {
        super.onSaveInstanceState(estado);
        if (web != null) web.saveState(estado);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    // ---------- Visual ----------

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private TextView texto(String t, int sp, boolean negrito) {
        TextView tv = new TextView(this);
        tv.setText(t);
        tv.setTextColor(CREME);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        tv.setGravity(Gravity.CENTER);
        if (negrito) tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setMaxWidth(dp(460));
        return tv;
    }

    private GradientDrawable fundoArredondado(int cor) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(cor);
        g.setCornerRadius(dp(14));
        return g;
    }

    /** No tablet o formulario nao estica de ponta a ponta. */
    private LinearLayout.LayoutParams larguraMaxima(LinearLayout.LayoutParams lp) {
        int largura = getResources().getDisplayMetrics().widthPixels - dp(56);
        if (largura > dp(460)) lp.width = dp(460);
        return lp;
    }
}

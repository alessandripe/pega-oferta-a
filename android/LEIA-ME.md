# App Android (APK)

Casca nativa que abre o painel em tela cheia. Na primeira vez pede o endereço do painel;
para trocar depois, segure o ícone do app > **Trocar endereço**.

## Gerar uma versão nova
1. Suba `versionCode` e `versionName` em `app/build.gradle`.
2. O workflow `.github/workflows/app-android.yml` roda sozinho ao mudar a pasta `android/`
   e deixa o APK **sem assinatura** num release de rascunho.
3. Assine com a chave do dono (`cumpadi-app.jks`, que NÃO fica no repositório), usando
   `assinar/Assinar.java` (biblioteca `com.android.tools.build:apksig:2.3.0` do Maven Central):
   ```
   javac -cp apksig-2.3.0.jar Assinar.java
   java --add-exports java.base/sun.security.x509=ALL-UNNAMED --add-exports java.base/sun.security.pkcs=ALL-UNNAMED \
        --add-exports java.base/sun.security.util=ALL-UNNAMED -cp apksig-2.3.0.jar:. \
        Assinar cumpadi-app.jks SENHA app-release-unsigned.apk Cumpadi-da-Promo.apk
   ```
Sempre a mesma chave: com outra, o Android não instala por cima da versão anterior.

import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;

public class Assinar {
  public static void main(String[] a) throws Exception {
    String ks = a[0], senha = a[1], entrada = a[2], saida = a[3];
    KeyStore k = KeyStore.getInstance("PKCS12");
    try (InputStream in = new FileInputStream(ks)) { k.load(in, senha.toCharArray()); }
    PrivateKey chave = (PrivateKey) k.getKey("cumpadi", senha.toCharArray());
    X509Certificate cert = (X509Certificate) k.getCertificate("cumpadi");
    ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("CUMPADI", chave, List.of(cert)).build();
    new ApkSigner.Builder(List.of(sc)).setInputApk(new File(entrada)).setOutputApk(new File(saida))
      .setV1SigningEnabled(false).setV2SigningEnabled(true).build().sign();
    ApkVerifier.Result r = new ApkVerifier.Builder(new File(saida)).build().verify();
    System.out.println("verificado=" + r.isVerified() + " v1=" + r.isVerifiedUsingV1Scheme() + " v2=" + r.isVerifiedUsingV2Scheme());
    for (Object e : r.getErrors()) System.out.println("ERRO " + e);
  }
}

package com.lingo.quora;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Base64;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import org.json.*;
import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.*;
import com.nimbusds.jose.jwk.*;
import com.nimbusds.jwt.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import okhttp3.*;
import okhttp3.dnsoverhttps.DnsOverHttps;
import java.util.concurrent.TimeUnit;

/** Adapted from the user's Lingo AI Android local Token Sharing client. No API key. */
final class ChatClient {
 static final String RESOURCE="https://api.openai.com/v1", AUTH="https://auth.openai.com", SCOPE="chatgpt.tokens.use.direct";
 private final SharedPreferences prefs;
 private volatile boolean dnsFallback;
 private final OkHttpClient http;
 private final Dns backupDns;
 private volatile boolean fallbackUsed;
 boolean fallbackEnabled(){return dnsFallback;}
 void setFallback(boolean enabled){dnsFallback=enabled;prefs.edit().putBoolean("dns_fallback",enabled).apply();}
 boolean usedFallback(){return fallbackUsed;}
 private List<InetAddress> resolve(String host)throws UnknownHostException{
  try{return Dns.SYSTEM.lookup(host);}catch(UnknownHostException first){
   if(!dnsFallback||!(host.equals("auth.openai.com")||host.equals("api.openai.com")))throw first;
   List<InetAddress> result=backupDns.lookup(host);fallbackUsed=true;return result;
  }
 }
 private volatile JSONObject account;
 private volatile ServerSocket listener;
 private volatile boolean cancelled;
 ChatClient(Context c){prefs=c.getSharedPreferences("auth",Context.MODE_PRIVATE);dnsFallback=prefs.getBoolean("dns_fallback",false);
  OkHttpClient resolverClient=new OkHttpClient.Builder().connectTimeout(8,TimeUnit.SECONDS).readTimeout(8,TimeUnit.SECONDS).callTimeout(12,TimeUnit.SECONDS).followRedirects(false).followSslRedirects(false).retryOnConnectionFailure(false).build();
  // Bootstrap addresses belong to Cloudflare, not OpenAI. TLS hostname verification remains enabled.
  backupDns=new DnsOverHttps.Builder().client(resolverClient).url(HttpUrl.get("https://cloudflare-dns.com/dns-query")).bootstrapDnsHosts(ip(1,1,1,1),ip(1,0,0,1)).includeIPv6(true).build();
  http=new OkHttpClient.Builder().dns(this::resolve).connectTimeout(15,TimeUnit.SECONDS).readTimeout(120,TimeUnit.SECONDS).callTimeout(180,TimeUnit.SECONDS).followRedirects(false).followSslRedirects(false).retryOnConnectionFailure(false).build();try{String saved=prefs.getString("session",null);if(saved!=null)account=new JSONObject(decrypt(saved));}catch(Exception ignored){prefs.edit().remove("session").apply();}}
 private static InetAddress ip(int a,int b,int c,int d){try{return InetAddress.getByAddress(new byte[]{(byte)a,(byte)b,(byte)c,(byte)d});}catch(UnknownHostException impossible){throw new AssertionError(impossible);}}
 static byte[] bytes(String s){return s.getBytes(StandardCharsets.UTF_8);}
 static String b64(byte[] b){return Base64.encodeToString(b,Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING);}
 static String random(){byte[] b=new byte[32];new SecureRandom().nextBytes(b);return b64(b);}
 static String hash(String s)throws Exception{return b64(MessageDigest.getInstance("SHA-256").digest(bytes(s)));}
 static String form(String... pairs)throws Exception{StringJoiner j=new StringJoiner("&");for(int i=0;i<pairs.length;i+=2)j.add(URLEncoder.encode(pairs[i],"UTF-8")+"="+URLEncoder.encode(pairs[i+1],"UTF-8"));return j.toString();}
 private java.security.Key key()throws Exception{KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);if(!ks.containsAlias("lingo_quora_auth_v1")){KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");g.init(new KeyGenParameterSpec.Builder("lingo_quora_auth_v1",KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());g.generateKey();}return ks.getKey("lingo_quora_auth_v1",null);}
 private String encrypt(String s)throws Exception{Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());return b64(c.getIV())+"."+b64(c.doFinal(bytes(s)));}
 private String decrypt(String s)throws Exception{String[] a=s.split("\\.",2);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(a[0],Base64.URL_SAFE)));return new String(c.doFinal(Base64.decode(a[1],Base64.URL_SAFE)),StandardCharsets.UTF_8);}
 private void save(JSONObject v)throws Exception{if(!prefs.edit().putString("session",encrypt(v.toString())).commit())throw new IOException("تعذر حفظ الجلسة");account=v;}
 boolean connected(){return account!=null;}
 String label(){JSONObject a=account;return a==null?"غير متصل":a.optString("email","ChatGPT");}
 synchronized void logout(){account=null;prefs.edit().remove("session").commit();}
 interface Browser{void open(String url);}
 void cancel(){cancelled=true;try{ServerSocket s=listener;if(s!=null)s.close();}catch(IOException ignored){}}
 synchronized void login(Browser browser)throws Exception{
  cancelled=false;checkConnection();if(cancelled)throw new IOException("أُلغي التفويض");String host=prefs.getString("host",null);if(host==null){host="urn:uuid:"+UUID.randomUUID();prefs.edit().putString("host",host).commit();}
  String prior=account==null?"":account.getString("client_id"),sub=account==null?"":account.getString("subject");
  String state=random(),nonce=random(),verifier=random();
  try(ServerSocket server=new ServerSocket(0,4,InetAddress.getByName("127.0.0.1"))){listener=server;server.setSoTimeout(1000);String redirect="http://127.0.0.1:"+server.getLocalPort()+"/auth/callback";
   String q=form("client_id",prior.isEmpty()?"dynamic_agent_client":prior,"ext_agent_host_id",host,"response_type","code","redirect_uri",redirect,"scope","openid profile email offline_access resource.invoke "+SCOPE,"resource",RESOURCE,"state",state,"nonce",nonce,"code_challenge_method","S256","code_challenge",hash(verifier));if(prior.isEmpty())q+="&"+form("agent_name_hint","Lingo AI Quora");
   browser.open(AUTH+"/api/accounts/authorize?"+q);long end=System.currentTimeMillis()+180000;
   while(!cancelled&&System.currentTimeMillis()<end){Socket incoming;try{incoming=server.accept();}catch(SocketTimeoutException timeout){continue;}
    try(Socket socket=incoming){socket.setSoTimeout(5000);BufferedReader in=new BufferedReader(new InputStreamReader(socket.getInputStream(),StandardCharsets.UTF_8));String line=in.readLine();if(line==null||line.length()>16000)continue;String[] parts=line.split(" ");Uri uri=parts.length==3&&parts[0].equals("GET")&&parts[1].startsWith("/")?Uri.parse("http://127.0.0.1"+parts[1]):Uri.EMPTY;boolean valid="/auth/callback".equals(uri.getPath())&&state.equals(uri.getQueryParameter("state"));String h;int count=0;while((h=in.readLine())!=null&&!h.isEmpty()&&++count<60){}
     String msg=valid?"<!doctype html><html lang='ar' dir='rtl'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Lingo AI Quora</title><body style='background:#171526;color:white;font:18px sans-serif;text-align:center;padding:40px 20px'><h1>Lingo AI Quora</h1><p>ارجع إلى التطبيق لإكمال التحقق من التفويض.</p></body></html>":"Invalid callback.";byte[] body=bytes(msg);socket.getOutputStream().write(bytes("HTTP/1.1 "+(valid?"200 OK":"400 Bad Request")+"\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\nContent-Length: "+body.length+"\r\n\r\n"));socket.getOutputStream().write(body);socket.getOutputStream().flush();if(!valid)continue;
     if(uri.getQueryParameter("error")!=null)throw new IOException("لم تكتمل الموافقة");String id=uri.getQueryParameter("client_id"),code=uri.getQueryParameter("code");if(id==null)id=prior;if(id.isEmpty()||id.equals("dynamic_agent_client")||!prior.isEmpty()&&!prior.equals(id)||code==null||code.isEmpty())throw new IOException("بيانات التسجيل غير صالحة");
     JSONObject t=token("grant_type","authorization_code","client_id",id,"code",code,"code_verifier",verifier,"redirect_uri",redirect,"resource",RESOURCE);
     JWTClaimsSet claims=verify(t.getString("id_token"),id,nonce);if(!sub.isEmpty()&&!sub.equals(claims.getSubject()))throw new IOException("الحساب مختلف؛ افصل الحساب السابق أولًا");if(!hasScope(t.optString("scope"))||t.optString("access_token").isEmpty())throw new IOException("لم يُمنح إذن استخدام الاشتراك (Token Sharing)");if(cancelled)throw new IOException("أُلغي التفويض");t.put("client_id",id).put("subject",claims.getSubject()).put("email",claims.getStringClaim("email")).put("expires",System.currentTimeMillis()+t.optLong("expires_in",3600)*1000);save(t);return;
    }
   }throw new IOException(cancelled?"أُلغي التفويض":"انتهت مهلة تسجيل الدخول");
  }finally{listener=null;}
 }
 static boolean hasScope(String s){return Arrays.asList(s.split("\\s+")).contains(SCOPE);}
 JWTClaimsSet verify(String token,String id,String nonce)throws Exception{SignedJWT jwt=SignedJWT.parse(token);JWKSet keys=JWKSet.parse(request(AUTH+"/.well-known/jwks.json",null,null,null));JWK jwk=keys.getKeyByKeyId(jwt.getHeader().getKeyID());JWSVerifier v;if(jwk instanceof RSAKey&&JWSAlgorithm.RS256.equals(jwt.getHeader().getAlgorithm()))v=new RSASSAVerifier((RSAKey)jwk);else if(jwk instanceof ECKey&&JWSAlgorithm.ES256.equals(jwt.getHeader().getAlgorithm()))v=new ECDSAVerifier((ECKey)jwk);else throw new SecurityException("خوارزمية التحقق غير مدعومة");if(!jwt.verify(v))throw new SecurityException("توقيع الهوية غير صالح");JWTClaimsSet c=jwt.getJWTClaimsSet();Date exp=c.getExpirationTime(),iat=c.getIssueTime();long now=System.currentTimeMillis();if(!AUTH.equals(c.getIssuer())||!c.getAudience().contains(id)||(c.getAudience().size()>1&&!id.equals(c.getStringClaim("azp")))||exp==null||exp.getTime()<now||iat==null||iat.getTime()>now+5000||!nonce.equals(c.getStringClaim("nonce"))||c.getSubject()==null)throw new SecurityException("هوية الحساب غير صالحة");return c;}
 JSONObject token(String... fields)throws Exception{return new JSONObject(request(AUTH+"/api/accounts/oauth/token",form(fields),"application/x-www-form-urlencoded",null));}
 synchronized String access()throws Exception{if(account==null)throw new IOException("سجّل الدخول أولًا");if(account.optLong("expires")>System.currentTimeMillis()+60000)return account.getString("access_token");JSONObject t=token("grant_type","refresh_token","client_id",account.getString("client_id"),"refresh_token",account.getString("refresh_token"),"resource",RESOURCE);if(t.optString("access_token").isEmpty()||t.has("scope")&&!hasScope(t.getString("scope")))throw new IOException("انتهى إذن الحساب");JSONObject next=new JSONObject(account.toString());for(Iterator<String> i=t.keys();i.hasNext();){String k=i.next();next.put(k,t.get(k));}next.put("expires",System.currentTimeMillis()+t.optLong("expires_in",3600)*1000);save(next);return next.getString("access_token");}
 // DNS failures can be retried because no request has reached the service. Never retry a submitted POST automatically.
 String request(String url,String data,String type,String bearer)throws Exception{
  long[] delays={0,2000,5000,10000};
  for(int attempt=0;attempt<delays.length;attempt++){
   if(delays[attempt]>0)Thread.sleep(delays[attempt]);
   Request.Builder rb=new Request.Builder().url(url);
   if(bearer!=null)rb.header("Authorization","Bearer "+bearer);
   if(data!=null)rb.post(RequestBody.create(bytes(data),MediaType.get(type)));
   try(Response response=http.newCall(rb.build()).execute()){
    int status=response.code();if(!response.isSuccessful())throw new IOException(status==429?"بلغت حد استخدام الاشتراك (429)":status==401||status==403?"التفويض غير صالح أو الحساب غير مؤهل ("+status+")":"تعذر الاتصال (HTTP "+status+")");
    ResponseBody body=response.body();if(body==null)throw new IOException("استجابة فارغة");
    try(InputStream in=body.byteStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1){out.write(buf,0,n);if(out.size()>4000000)throw new IOException("الاستجابة كبيرة جدًا");}return out.toString("UTF-8");}
   }catch(UnknownHostException e){if(attempt==delays.length-1)throw e;}
  }
  throw new IOException("تعذر الوصول إلى الخادم");
 }
 void checkConnection()throws Exception{
  fallbackUsed=false;
  JWKSet.parse(request(AUTH+"/.well-known/jwks.json",null,null,null));
  resolve("api.openai.com");
 }
 static String friendly(Throwable error){
  for(Throwable e=error;e!=null;e=e.getCause()){
   if(e instanceof UnknownHostException)return "تعذر حل عنوان OpenAI. فعّل DNS الاحتياطي أو تحقق من سماح VPN لهذا التطبيق، ثم أعد المحاولة.";
   if(e instanceof javax.net.ssl.SSLException)return "تعذر تأمين الاتصال. تحقق من الوقت والتاريخ وإعدادات الشبكة.";
   if(e instanceof SocketTimeoutException)return "انتهت مهلة الاتصال. حاول مجددًا على شبكة مستقرة.";
   if(e instanceof ConnectException)return "تعذر الاتصال بالخادم. تحقق من الإنترنت وVPN.";
  }
  String msg=error.getMessage();return msg!=null&&msg.matches("(?s).*HTTP [0-9]{3}.*|.*\\([0-9]{3}\\).*")?msg:msg!=null&&msg.matches("(?s).*[\\u0600-\\u06FF].*")?msg:"تعذر إكمال العملية. أعد المحاولة.";
 }
 JSONArray models()throws Exception{JSONObject r=new JSONObject(request(RESOURCE+"/models",null,null,access()));JSONArray a=r.optJSONArray("models");if(a==null)a=r.optJSONArray("data");JSONArray out=new JSONArray();if(a!=null)for(int i=0;i<a.length();i++){JSONObject m=a.optJSONObject(i);if(m==null||m.has("visibility")&&!"list".equals(m.optString("visibility")))continue;String id=m.optString("slug",m.optString("id"));if(!id.isEmpty())out.put(new JSONObject().put("id",id).put("name",m.optString("display_name",id)));}return out;}
 String translate(String model,String text,TranslationProfile profile)throws Exception{
  return response(model,text,profile.instructions());
 }
 JSONArray translateBlocks(String model,JSONArray blocks,TranslationProfile profile)throws Exception{
  JSONArray result=new JSONArray();
  for(int start=0;start<blocks.length();){
   JSONArray batch=new JSONArray();int size=0;
   while(start<blocks.length()&&batch.length()<20){JSONObject item=blocks.getJSONObject(start);int length=item.getString("text").length();if(batch.length()>0&&size+length>7000)break;batch.put(item);size+=length;start++;}
   String raw=response(model,batch.toString(),profile.instructions()+"\nThe input is a JSON array of blocks with integer id and text. Translate each independently; return ONLY a JSON array with the same ids and translated text, no omitted, merged or split blocks. No markdown fences.");
   JSONArray rows=new JSONArray(raw.replaceAll("(?s)^```(?:json)?\\s*|\\s*```$", ""));Set<Integer> expected=new HashSet<>();for(int i=0;i<batch.length();i++)expected.add(batch.getJSONObject(i).getInt("id"));
   if(rows.length()!=expected.size())throw new IOException("عدد الفقرات غير مطابق");
   for(int i=0;i<rows.length();i++){JSONObject row=rows.getJSONObject(i);Object id=row.get("id");String t=row.getString("text");if(!(id instanceof Integer)||!expected.remove((Integer)id)||t.trim().isEmpty()||t.length()>24000)throw new IOException("صيغة الترجمة غير مطابقة");result.put(new JSONObject().put("id",id).put("text",t));}
  }return result;
 }
 private String response(String model,String text,String instructions)throws Exception{
  JSONObject body=new JSONObject().put("model",model).put("store",false).put("stream",true).put("instructions",instructions).put("input",new JSONArray().put(new JSONObject().put("role","user").put("content",text)));
  String s=request(RESOURCE+"/responses",body.toString(),"application/json",access());StringBuilder output=new StringBuilder();boolean completed=false;for(String line:s.split("\n")){if(!line.startsWith("data:"))continue;String p=line.substring(5).trim();if(p.isEmpty()||p.equals("[DONE]"))continue;JSONObject e=new JSONObject(p);String type=e.optString("type");if(type.equals("response.output_text.delta"))output.append(e.optString("delta"));if(type.equals("response.completed"))completed=true;if(Arrays.asList("response.failed","response.incomplete","error").contains(type))throw new IOException("لم تكتمل الترجمة");}if(!completed||output.toString().trim().isEmpty())throw new IOException("انقطع الاتصال أو لم تكتمل الترجمة");return output.toString().trim();
 }
}

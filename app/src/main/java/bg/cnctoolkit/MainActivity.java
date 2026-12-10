package bg.cnctoolkit;
import android.app.Activity;import android.content.Intent;import android.net.Uri;import android.os.Bundle;import android.webkit.*;
public class MainActivity extends Activity{
 WebView w;ValueCallback<Uri[]> cb;
 @Override protected void onCreate(Bundle b){super.onCreate(b);w=new WebView(this);
  WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(true);s.setMediaPlaybackRequiresUserGesture(false);
  if(checkSelfPermission(android.Manifest.permission.CAMERA)!=0)requestPermissions(new String[]{android.Manifest.permission.CAMERA},2);
  w.setWebChromeClient(new WebChromeClient(){@Override public void onPermissionRequest(PermissionRequest r){r.grant(r.getResources());}
   @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> c,FileChooserParams p){
   cb=c;Intent i=new Intent(Intent.ACTION_GET_CONTENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,p.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);startActivityForResult(i,1);return true;}});
  w.addJavascriptInterface(new Object(){@JavascriptInterface public void post(final int id,final String u,final String h,final String b){new Thread(()->{String r;
   try{java.net.HttpURLConnection c=(java.net.HttpURLConnection)new java.net.URL(u).openConnection();c.setRequestMethod("POST");c.setDoOutput(true);c.setConnectTimeout(30000);c.setReadTimeout(240000);
    org.json.JSONObject o=new org.json.JSONObject(h);java.util.Iterator<String> k=o.keys();while(k.hasNext()){String n=k.next();c.setRequestProperty(n,o.getString(n));}
    c.getOutputStream().write(b.getBytes("UTF-8"));java.io.InputStream in=c.getResponseCode()<400?c.getInputStream():c.getErrorStream();
    java.io.ByteArrayOutputStream bo=new java.io.ByteArrayOutputStream();byte[] buf=new byte[8192];int m;while((m=in.read(buf))>0)bo.write(buf,0,m);r=bo.toString("UTF-8");}
   catch(Exception e){r="{\"error\":{\"message\":"+org.json.JSONObject.quote(String.valueOf(e))+"}}";}
   final String fr=r;w.post(()->w.evaluateJavascript("__cb("+id+","+org.json.JSONObject.quote(fr)+")",null));}).start();}},"Native");
  w.loadUrl("file:///android_asset/index.html");setContentView(w);}
 @Override protected void onActivityResult(int r,int c,Intent d){if(cb!=null){Uri[] u=WebChromeClient.FileChooserParams.parseResult(c,d);if(c==RESULT_OK&&d!=null&&d.getClipData()!=null){u=new Uri[d.getClipData().getItemCount()];for(int k=0;k<u.length;k++)u[k]=d.getClipData().getItemAt(k).getUri();}cb.onReceiveValue(u);cb=null;}}
 @Override public void onBackPressed(){if(w.canGoBack())w.goBack();else super.onBackPressed();}}

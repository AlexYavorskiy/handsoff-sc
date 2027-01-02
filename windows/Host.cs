using System;
using System.IO;
using System.Speech.Synthesis;
using System.Text;
using System.Drawing;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class Host : Form {
    const string Home="https://handsoff.invalid/index.html";
    readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    readonly WebView2 web=new WebView2();
    readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=4000000};
    Process helper;
    StreamWriter writer;
    bool closed;
    readonly NotifyIcon tray=new NotifyIcon();
    [STAThread] static void Main(){
        Application.EnableVisualStyles();
        Application.Run(new Host());
    }
    Host(){
        Text="Handsoff SC";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        ClientSize=new Size(1030,620);
        MinimumSize=new Size(680,440);
        StartPosition=FormStartPosition.CenterScreen;
        AutoScaleMode=AutoScaleMode.Dpi;
        BackColor=Color.FromArgb(7,15,25);
        web.DefaultBackgroundColor=BackColor;
        web.Dock=DockStyle.Fill;
        Controls.Add(web);
        tray.Icon=Icon;
        tray.Click+=delegate { if(!closed)web.CoreWebView2.PostWebMessageAsJson("[\"mute\",\"\"]"); };
        Shown+=Initialize;
        FormClosed+=delegate { closed=true; Stop(); tray.Dispose(); };
    }
    SpeechSynthesizer speaker;
    void Silence(){
        if(speaker==null)return;
        var last=speaker;
        speaker=null;
        try{last.SpeakAsyncCancelAll();last.Dispose();}catch{}
    }
    void VoiceUnavailable(){
        Silence();
        if(!closed)web.CoreWebView2.PostWebMessageAsJson("[\"altitudeError\",\"\"]");
    }
    void Altitude(string language,int meters){
        if(meters<0){Silence();return;}
        if(meters>500||!("ru"==language||"en"==language||"de"==language||"zh"==language))return;
        try{
            if(speaker==null||speaker.Voice.Culture.TwoLetterISOLanguageName!=language){
                Silence();
                speaker=new SpeechSynthesizer();
                foreach(var v in speaker.GetInstalledVoices()){
                    if(!v.Enabled||v.VoiceInfo.Culture.TwoLetterISOLanguageName!=language)continue;
                    speaker.SelectVoice(v.VoiceInfo.Name);
                    speaker.Rate=2;
                    speaker.SetOutputToDefaultAudioDevice();
                    speaker.SpeakCompleted+=delegate(object sender,SpeakCompletedEventArgs evt){
                        if(sender==speaker&&!evt.Cancelled&&evt.Error!=null)VoiceUnavailable();
                    };
                    return; // Warm up without reading out an old sample.
                }
                VoiceUnavailable();
                return;
            }
            if(meters>0){
                speaker.SpeakAsyncCancelAll();
                speaker.SpeakAsync(meters.ToString(System.Globalization.CultureInfo.InvariantCulture));
            }
        }catch(Exception){VoiceUnavailable();}
    }
    // Keep navigation and landing on separate channels so a reset of the
    // landing instruments cannot cancel a pending location prompt.
    SpeechSynthesizer replies;
    Prompt activeReply;
    int replyId;
    void StopReplies(){
        activeReply=null;
        replyId=0;
        var last=replies;
        replies=null;
        if(last!=null)try{last.SpeakAsyncCancelAll();last.Dispose();}catch{}
    }
    void ReplyResult(int ticket){
        if(!closed)web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new string[]{"uttered",ticket.ToString()}));
    }
    void Narrate(string language,string line,int ticket){
        if(ticket<=0){StopReplies();return;}
        if(String.IsNullOrEmpty(line)||line.Length>3500||!("ru"==language||"en"==language||"de"==language||"zh"==language)){
            ReplyResult(-ticket);return;
        }
        try{
            if(replies==null||replies.Voice.Culture.TwoLetterISOLanguageName!=language){
                StopReplies();
                replies=new SpeechSynthesizer();
                string selected=null;
                foreach(var v in replies.GetInstalledVoices()){
                    if(v.Enabled&&v.VoiceInfo.Culture.TwoLetterISOLanguageName==language){selected=v.VoiceInfo.Name;break;}
                }
                if(selected==null){StopReplies();ReplyResult(-ticket);return;}
                replies.SelectVoice(selected);
                replies.Rate=1;
#if CHECK
                replies.SetOutputToNull();
#else
                replies.SetOutputToDefaultAudioDevice();
#endif
                replies.SpeakCompleted+=delegate(object sender,SpeakCompletedEventArgs e){
                    if(closed)return;
                    BeginInvoke((Action)delegate{
                        if(closed||sender!=replies||e.Prompt!=activeReply)return;
                        int done=replyId;
                        activeReply=null;
                        replyId=0;
                        ReplyResult(e.Cancelled||e.Error!=null?-done:done);
                    });
                };
            }
            if(activeReply!=null)replies.SpeakAsyncCancelAll();
            replyId=ticket;
            activeReply=replies.SpeakAsync(line);
        }catch(Exception){StopReplies();ReplyResult(-ticket);}
    }
    void Stop(){
        StopReplies();
        Silence();
        tray.Visible=false;
        if(writer!=null){try{writer.Dispose();}catch{} writer=null;}
        if(helper!=null){
            try {if(!helper.WaitForExit(600))helper.Kill();}catch{}
            helper.Dispose();
            helper=null;
        }
    }
    void Fail(string message){
        if(closed)return;
#if CHECK
        File.WriteAllText(Path.Combine(root,"qa.result"),message);
#else
        MessageBox.Show(message,"Handsoff SC");
#endif
        Close();
    }
    void StartHelper(){
        Stop();
        Process p=new Process();
        p.StartInfo=new ProcessStartInfo(Path.Combine(root,@"runtime\bin\java.exe"),
          "-Dfile.encoding=UTF-8 -cp \"classes;lib/*\" local.vektor.Desktop"){
            WorkingDirectory=root, UseShellExecute=false, CreateNoWindow=true,
            RedirectStandardInput=true,RedirectStandardOutput=true,StandardOutputEncoding=Encoding.UTF8
        };
        p.OutputDataReceived+=delegate(object sender, DataReceivedEventArgs evt){
            if(closed||p!=helper)return;
            string line=evt.Data;
            if(line!=null && (!line.StartsWith("[\"")||line.Length>4000000))return;
            long time=Stopwatch.GetTimestamp();
            try{BeginInvoke((Action)delegate{
                if(closed||p!=helper)return;
                if(line==null){Fail("Handsoff SC · Local game service stopped.");return;}
                if(Stopwatch.GetTimestamp()-time>Stopwatch.Frequency/2 && line.StartsWith("[\"frame\""))return;
                web.CoreWebView2.PostWebMessageAsJson(line);
            });}catch(InvalidOperationException){}
        };
        p.Start();helper=p;
        writer=new StreamWriter(p.StandardInput.BaseStream,new UTF8Encoding(false)){AutoFlush=true};
        p.BeginOutputReadLine();
    }
    void Pairing(string value,bool cloud=false){
        try{
            string folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"HandsoffSC");
#if CHECK
            folder=Path.Combine(root,"test-data");
#endif
            string path=Path.Combine(folder,cloud?"crew-personal.dat":"pairing.dat");
            if(value==null){
                string stored=File.Exists(path)?Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(path),null,DataProtectionScope.CurrentUser)):"";
                web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new string[]{cloud?"cloudKey":"syncLoad",stored}));
            }else if(value.Length==0){
                File.Delete(path);
            }else if(value.Length<512){
                string temp=path+".new";
                File.WriteAllBytes(temp,ProtectedData.Protect(Encoding.UTF8.GetBytes(value),null,DataProtectionScope.CurrentUser));
                if(File.Exists(path))File.Replace(temp,path,null);else File.Move(temp,path);
            }
        }catch(Exception){web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new string[]{cloud?"cloudFailed":"syncFailed",""}));}
    }
    void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=Home||closed)return;
        try{
            string line=e.TryGetWebMessageAsString();
            if(line.Length>4000000||line.IndexOfAny(new char[]{'\r','\n'})>=0)return;
            object[] a=json.Deserialize<object[]>(line);
            switch((string)a[0]){
#if CHECK
                case "qa": File.WriteAllText(Path.Combine(root,"qa.result"),(string)a[1]); Close();return;
#endif
                case "ready": StartHelper();return;
                case "indicator":
                    tray.Visible=(bool)a[1];
                    Text=tray.Visible?"Handsoff SC  •  "+a[2]:"Handsoff SC";
                    tray.Text=Text.Substring(0,Math.Min(63,Text.Length));return;
                case "narrate":Narrate((string)a[1],(string)a[2],(int)a[3]);return;
                case "altitude":Altitude((string)a[1],(int)a[2]);return;
                case "openUEX":{
                    string url=a[1] as string;
                    if(url!=null && url.Length<1024 && System.Text.RegularExpressions.Regex.IsMatch(url,
                        @"\Ahttps://uexcorp\.space/(?:(?:commodities|items)/info/name/[a-z0-9-]+/|commodities/|search\?q=[A-Za-z0-9%._~!*'()-]+)\z")){
                        try { Process.Start(new ProcessStartInfo(url){UseShellExecute=true}); } catch {}
                    }
                    return;
                }
                case "cloudKey":Pairing((string)a[1],true);return;
                case "profilePrefs":Pairing((string)a[1]);return;
                case "crew":case "sync":case "listen":case "cancel":case "connect":case "disconnect":case "press":
                    if(writer!=null)writer.WriteLine(line);return;
            }
        }catch(Exception){Fail("Handsoff SC · Local service unavailable.");}
    }
    async void Initialize(object sender,EventArgs args){
        try{
            var folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"HandsoffSC","WebView");
#if CHECK
            folder=Path.Combine(root,"test-data");
            Hide();
#endif
            var opts=new CoreWebView2EnvironmentOptions("--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows");
            var env=await CoreWebView2Environment.CreateAsync(null,folder,opts);
            await web.EnsureCoreWebView2Async(env);
            var browser=web.CoreWebView2;
            browser.Settings.AreDefaultContextMenusEnabled=false;
            browser.Settings.AreDevToolsEnabled=false;
            browser.Settings.AreBrowserAcceleratorKeysEnabled=false;
            browser.Settings.IsGeneralAutofillEnabled=false;
            browser.Settings.IsPasswordAutosaveEnabled=false;
            browser.Settings.AreHostObjectsAllowed=false;
            browser.SetVirtualHostNameToFolderMapping("handsoff.invalid",Path.Combine(root,"ui"),CoreWebView2HostResourceAccessKind.Deny);
            browser.NavigationStarting+=delegate(object source,CoreWebView2NavigationStartingEventArgs e){
                if(e.Uri!=Home)e.Cancel=true;
                else Stop();
            };
            browser.NewWindowRequested+=delegate(object source,CoreWebView2NewWindowRequestedEventArgs e){e.Handled=true;};
            browser.PermissionRequested+=delegate(object source,CoreWebView2PermissionRequestedEventArgs e){e.State=CoreWebView2PermissionState.Deny;};
            browser.ProcessFailed+=delegate {Stop();};
            browser.WebMessageReceived+=Message;
            browser.Navigate(Home);
        }catch(Exception ex){Fail("Handsoff SC · Microsoft Edge WebView2 Runtime required.\n"+ex.GetType().Name);}
    }
}

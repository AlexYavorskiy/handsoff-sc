using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Diagnostics;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class Host : Form {
    const string Home="https://handsoff.invalid/index.html";
    readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    readonly WebView2 web=new WebView2();
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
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
    void Stop(){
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
            if(line!=null && (!line.StartsWith("[\"")||line.Length>300000))return;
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
    void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=Home||closed)return;
        try{
            string line=e.TryGetWebMessageAsString();
            if(line.Length>4096||line.IndexOfAny(new char[]{'\r','\n'})>=0)return;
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
                case "listen":case "cancel":case "connect":case "disconnect":case "press":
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

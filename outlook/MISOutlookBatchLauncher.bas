Attribute VB_Name = "MISOutlookBatchLauncher"
Option Explicit

Public Sub RunLatestMISBatch()
    On Error GoTo Failed

    Dim fso As Object
    Dim wsh As Object
    Dim folder As Object
    Dim candidate As Object
    Dim scriptFile As Object
    Dim scriptHeader As String
    Dim latestPath As String
    Dim latestModified As Date
    Dim downloads As String
    Dim answer As VbMsgBoxResult

    Set fso = CreateObject("Scripting.FileSystemObject")
    Set wsh = CreateObject("WScript.Shell")
    downloads = wsh.ExpandEnvironmentStrings("%USERPROFILE%\Downloads")

    If Not fso.FolderExists(downloads) Then
        MsgBox "Downloads folder was not found:" & vbCrLf & downloads, vbExclamation, "MIS Outlook batch"
        Exit Sub
    End If

    Set folder = fso.GetFolder(downloads)
    For Each candidate In folder.Files
        If LCase$(fso.GetExtensionName(candidate.Name)) = "vbs" _
            And LCase$(Left$(candidate.Name, 12)) = "mis-outlook-" Then
            If Len(latestPath) = 0 Or candidate.DateLastModified > latestModified Then
                latestPath = candidate.Path
                latestModified = candidate.DateLastModified
            End If
        End If
    Next candidate

    If Len(latestPath) = 0 Then
        MsgBox "No MIS Outlook script was found in Downloads. Create a batch from the MIS website first.", vbInformation, "MIS Outlook batch"
        Exit Sub
    End If

    Set scriptFile = fso.OpenTextFile(latestPath, 1, False)
    scriptHeader = scriptFile.ReadLine
    scriptFile.Close
    If InStr(1, scriptHeader, "Pratham MIS Tracker: sends", vbTextCompare) = 0 Then
        MsgBox "The newest matching file is not a recognized MIS mail script. Nothing was run.", vbExclamation, "MIS Outlook batch"
        Exit Sub
    End If

    answer = MsgBox( _
        "Run this MIS Outlook script?" & vbCrLf & vbCrLf & latestPath & vbCrLf & _
        "Check that this is the batch you just downloaded. The script will show its own send confirmation.", _
        vbQuestion Or vbYesNo Or vbDefaultButton2, _
        "MIS Outlook batch")
    If answer <> vbYes Then Exit Sub

    wsh.Run "wscript.exe " & Chr$(34) & latestPath & Chr$(34), 1, True
    MsgBox "The MIS script has closed. Check Outlook Outbox for scheduled messages and Sent Items for messages Outlook has sent.", _
        vbInformation, "MIS Outlook batch"
    Exit Sub

Failed:
    MsgBox "Could not run the MIS Outlook script." & vbCrLf & Err.Description, vbCritical, "MIS Outlook batch"
End Sub

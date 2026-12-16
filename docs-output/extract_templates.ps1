Add-Type -AssemblyName System.IO.Compression.FileSystem

$outPath = "E:\gamedev-platform\docs-output\templates_extracted.txt"
$sb = New-Object System.Text.StringBuilder

function Read-ZipText($zip, $entryName) {
  $entry = $zip.GetEntry($entryName)
  if ($null -eq $entry) { return $null }
  $sr = New-Object System.IO.StreamReader($entry.Open(), [System.Text.Encoding]::UTF8)
  $txt = $sr.ReadToEnd()
  $sr.Close()
  return $txt
}

# 1. XLSX
$xlsxPath = "C:\Users\youmi\Downloads\기능명세서 예시.xlsx"
[void]$sb.AppendLine("==================== [1] XLSX: 기능명세서 예시.xlsx ====================")
if (Test-Path $xlsxPath) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($xlsxPath)
  $shared = @()
  $ssXml = Read-ZipText $zip "xl/sharedStrings.xml"
  if ($ssXml) {
    [xml]$doc = $ssXml
    foreach ($si in $doc.sst.si) {
      if ($si.t) { $shared += [string]$si.t }
      elseif ($si.r) { $shared += (($si.r | ForEach-Object { $_.t }) -join "") }
      else { $shared += "" }
    }
  }
  $wbXml = Read-ZipText $zip "xl/workbook.xml"
  if ($wbXml) {
    [xml]$wb = $wbXml
    $sheets = @($wb.workbook.sheets.sheet)
    for ($i = 0; $i -lt $sheets.Count; $i++) {
      $sname = $sheets[$i].name
      [void]$sb.AppendLine("--- Sheet $($i+1): $sname ---")
      $sheetXml = Read-ZipText $zip "xl/worksheets/sheet$($i+1).xml"
      if ($sheetXml) {
        [xml]$sdoc = $sheetXml
        $rows = @($sdoc.worksheet.sheetData.row)
        foreach ($row in $rows) {
          $vals = @()
          foreach ($c in @($row.c)) {
            $ref = $c.r
            $v = ""
            if ($c.t -eq "s" -and $null -ne $c.v) {
              $idx = [int]$c.v
              if ($idx -ge 0 -and $idx -lt $shared.Count) { $v = $shared[$idx] }
            } elseif ($c.t -eq "inlineStr" -and $c.is.t) {
              $v = [string]$c.is.t
            } elseif ($null -ne $c.v) {
              $v = [string]$c.v
            }
            $v = ($v -replace "[\r\n]+", " ").Trim()
            if ($v -ne "") { $vals += "${ref}:$v" }
          }
          if ($vals.Count -gt 0) {
            [void]$sb.AppendLine("Row $($row.r): " + ($vals -join " | "))
          }
        }
      }
    }
  }
  $zip.Dispose()
} else {
  [void]$sb.AppendLine("FILE NOT FOUND: $xlsxPath")
}

# 2. PPTX
$pptxPath = "C:\Users\youmi\Downloads\화면설계서 예시.pptx"
[void]$sb.AppendLine("")
[void]$sb.AppendLine("==================== [2] PPTX: 화면설계서 예시.pptx ====================")
if (Test-Path $pptxPath) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($pptxPath)
  $slides = $zip.Entries | Where-Object { $_.FullName -match '^ppt/slides/slide(\d+)\.xml$' } | Sort-Object { [int]([regex]::Match($_.FullName, 'slide(\d+)\.xml$').Groups[1].Value) }
  foreach ($sl in $slides) {
    [void]$sb.AppendLine("--- $($sl.FullName) ---")
    $sXml = Read-ZipText $zip $sl.FullName
    if ($sXml) {
      $matches = [regex]::Matches($sXml, '<a:t[^>]*>(.*?)</a:t>')
      $texts = @()
      foreach ($m in $matches) {
        $t = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value).Trim()
        if ($t -ne "") { $texts += $t }
      }
      [void]$sb.AppendLine(($texts -join " | "))
    }
  }
  $zip.Dispose()
} else {
  [void]$sb.AppendLine("FILE NOT FOUND: $pptxPath")
}

# 3. DOCX
$docxPath = "C:\Users\youmi\Downloads\기말 프로젝트 개인보고서 양식.docx"
[void]$sb.AppendLine("")
[void]$sb.AppendLine("==================== [3] DOCX: 기말 프로젝트 개인보고서 양식.docx ====================")
if (Test-Path $docxPath) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($docxPath)
  $dXml = Read-ZipText $zip "word/document.xml"
  if ($dXml) {
    $pMatches = [regex]::Matches($dXml, '<w:p[\s>][\s\S]*?</w:p>')
    $lineNo = 0
    foreach ($pm in $pMatches) {
      $tMatches = [regex]::Matches($pm.Value, '<w:t[^>]*>(.*?)</w:t>')
      $line = ""
      foreach ($tm in $tMatches) {
        $line += [System.Net.WebUtility]::HtmlDecode($tm.Groups[1].Value)
      }
      $line = $line.Trim()
      if ($line -ne "") {
        $lineNo++
        [void]$sb.AppendLine("P${lineNo}: $line")
      }
    }
  }
  $zip.Dispose()
} else {
  [void]$sb.AppendLine("FILE NOT FOUND: $docxPath")
}

[System.IO.File]::WriteAllText($outPath, $sb.ToString(), [System.Text.Encoding]::UTF8)
Write-Host "Extracted all 3 templates to $outPath"


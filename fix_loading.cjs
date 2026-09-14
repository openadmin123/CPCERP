const fs = require('fs');
const path = require('path');

const filesToPatch = [
  'MaterialModule.tsx',
  'ProductModule.tsx',
  'PurchasingModule.tsx',
  'StatusModule.tsx',
  'OutboundModule.tsx',
  'UserModule.tsx',
  'LogsModule.tsx'
];

for (const filename of filesToPatch) {
  const filepath = path.join(__dirname, 'src/components', filename);
  if (!fs.existsSync(filepath)) continue;
  
  let content = fs.readFileSync(filepath, 'utf8');

  // Find the primary load function like loadData, fetchData, etc.
  // The simplest is to just do a search and replace for the end of the try catch block inside them, or just look for the first loadData / fetchData and append to the Promise or try/catch.
  // Actually, wait, let's look for `setProducts(prodRes.data);` etc.
  // Better yet, just find the definition of `useEffect(() => { loadData(); ... })` or similar and wrap it! No, wait. 
  // Let's just find the `catch(err) {` and `showToast` in loadData or fetchData and add `setIsLoading(false)` to a finally block.
  
  if (filename === 'ProductModule.tsx') {
    content = content.replace(/catch\(err\) \{\n      console.error\(err\);\n      showToast\('从服务器加载数据失败', 'err'\);\n      setProducts\(\[\]\);\n    \}/, 
      "catch(err) {\n      console.error(err);\n      showToast('从服务器加载数据失败', 'err');\n      setProducts([]);\n    } finally {\n      setIsLoading(false);\n    }");
  } else if (filename === 'MaterialModule.tsx') {
    content = content.replace(/catch \(err\) \{\n      console.error\(err\);\n      showToast\('加载数据失败', 'err'\);\n    \}/,
      "catch (err) {\n      console.error(err);\n      showToast('加载数据失败', 'err');\n    } finally {\n      setIsLoading(false);\n    }");
  } else if (filename === 'PurchasingModule.tsx') {
    content = content.replace(/catch \(err\) \{\n      console.error\('Failed to load active purchases', err\);\n      showToast\('加载数据失败', 'err'\);\n    \}/,
      "catch (err) {\n      console.error('Failed to load active purchases', err);\n      showToast('加载数据失败', 'err');\n    } finally {\n      setIsLoading(false);\n    }");
  } else if (filename === 'StatusModule.tsx') {
    content = content.replace(/catch \(err\) \{\n      console.error\('Load status data failed', err\);\n    \}/,
      "catch (err) {\n      console.error('Load status data failed', err);\n    } finally {\n      setIsLoading(false);\n    }");
  } else if (filename === 'OutboundModule.tsx') {
    content = content.replace(/catch \(err\) \{\n      console.error\('Load outbound data failed', err\);\n    \}/,
      "catch (err) {\n      console.error('Load outbound data failed', err);\n    } finally {\n      setIsLoading(false);\n    }");
  } else if (filename === 'UserModule.tsx') {
    content = content.replace(/catch \(err\) \{\n      showToast\('加载用户列表失败', 'err'\);\n    \}/,
      "catch (err) {\n      showToast('加载用户列表失败', 'err');\n    } finally {\n      setIsLoading(false);\n    }");
  } else if (filename === 'LogsModule.tsx') {
    content = content.replace(/catch \(err\) \{\n      console.error\('Load logs failed', err\);\n    \}/,
      "catch (err) {\n      console.error('Load logs failed', err);\n    } finally {\n      setIsLoading(false);\n    }");
  }

  // Also in some files, if the end of try block doesn't set isLoading(false), we need it there too.
  // The simplest is to add it in finally block. The above replacements add `finally { setIsLoading(false); }`.
  // Wait, if it succeeds, it will hit finally! Yes, try-catch-finally executes finally in both success and error cases. So this is perfect.

  fs.writeFileSync(filepath, content, 'utf8');
  console.log(`Fixed ${filename}`);
}

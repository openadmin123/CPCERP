const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// We have 
// {!isFormOpen ? (
//   <>...
//     </div>
//   </>
// ) : (
//   <div className="bg-white ...">
//      ... sections ...
//   </div>
// )}
// Let's replace the whole bottom block from handleSubmit button to the end.
content = content.replace(
  /            <div className="flex justify-end pt-4">[\s\S]*/,
  `            <div className="flex justify-end pt-4">
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Save className="h-5 w-5" />
                )}
                <span className="font-medium">保存开发档案</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}`
);
// I think there is an extra <section> unclosed or too many div closures. Let's look for sections.
const sections = content.match(/<section/g) || [];
const closedSections = content.match(/<\/section>/g) || [];
console.log("Sections: ", sections.length, "Closed: ", closedSections.length);

const divs = content.match(/<div/g) || [];
const closedDivs = content.match(/<\/div>/g) || [];
console.log("Divs: ", divs.length, "Closed: ", closedDivs.length);

fs.writeFileSync(file, content, 'utf8');
